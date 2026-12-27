const ACTIVE_TAB_KEY = "tm-active-browser-tab";
const tabId = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const TAB_SHORTCUT_WINDOW_MS = 900;
let tabSwitchSequence = 0;

function readActivation(value) {
	try {
		const activation = JSON.parse(value);
		return typeof activation?.tabId === "string" && Number.isFinite(activation.at) ? activation : null;
	} catch {
		return null;
	}
}

// An active page from this site can confirm a switch even on browsers that share
// the same visibility event for a tab switch, app switch and screen lock.
export function announceActiveBrowserTab() {
	if (window.top !== window) return undefined;
	let timer;
	const schedule = () => {
		window.clearTimeout(timer);
		if (document.hidden) return;
		timer = window.setTimeout(() => {
			if (document.hidden || !document.hasFocus()) return;
			try {
				localStorage.setItem(ACTIVE_TAB_KEY, JSON.stringify({ tabId, at: Date.now() }));
			} catch {
				// Private browsing and blocked storage must not interrupt the exam.
			}
		}, 60);
	};
	document.addEventListener("visibilitychange", schedule);
	window.addEventListener("focus", schedule);
	window.addEventListener("pageshow", schedule);
	schedule();
	return () => {
		window.clearTimeout(timer);
		document.removeEventListener("visibilitychange", schedule);
		window.removeEventListener("focus", schedule);
		window.removeEventListener("pageshow", schedule);
	};
}

export function watchConfirmedTabSwitch(onSwitch) {
	let hiddenAt = null;
	let confirmedWhileHidden = false;
	let lastTabShortcutAt = -Infinity;
	const isOtherTab = (activation, firstHiddenAt) =>
		activation && activation.tabId !== tabId && activation.at >= firstHiddenAt;
	const confirm = (firstHiddenAt) => {
		if (confirmedWhileHidden) return;
		confirmedWhileHidden = true;
		onSwitch(`${tabId}-${firstHiddenAt}-${++tabSwitchSequence}`);
	};

	const handleKeyDown = (event) => {
		if (event.ctrlKey && !event.altKey && !event.metaKey &&
			["Tab", "PageUp", "PageDown"].includes(event.key)) {
			lastTabShortcutAt = Date.now();
		}
	};
	const handleVisibility = () => {
		if (document.hidden) {
			if (hiddenAt !== null) return;
			hiddenAt = Date.now();
			confirmedWhileHidden = false;
			if (hiddenAt - lastTabShortcutAt <= TAB_SHORTCUT_WINDOW_MS) confirm(hiddenAt);
			lastTabShortcutAt = -Infinity;
			return;
		}
		if (hiddenAt === null) return;
		const firstHiddenAt = hiddenAt;
		hiddenAt = null;
		// A mobile browser may deliver the storage event only on resume.
		try {
			if (isOtherTab(readActivation(localStorage.getItem(ACTIVE_TAB_KEY)), firstHiddenAt)) confirm(firstHiddenAt);
		} catch {
			// No confirmation is available.
		}
	};
	const handleStorage = (event) => {
		if (event.key !== ACTIVE_TAB_KEY || hiddenAt === null || !document.hidden) return;
		if (isOtherTab(readActivation(event.newValue), hiddenAt)) confirm(hiddenAt);
	};
	window.addEventListener("keydown", handleKeyDown, true);
	window.addEventListener("storage", handleStorage);
	document.addEventListener("visibilitychange", handleVisibility);
	return () => {
		window.removeEventListener("keydown", handleKeyDown, true);
		window.removeEventListener("storage", handleStorage);
		document.removeEventListener("visibilitychange", handleVisibility);
	};
}

export function createTabSwitchQueue(attemptId, startedAt, { send, onAction, onError }) {
	const key = `tm-exam-tab-events:${attemptId}:${startedAt}`;
	let pending = [];
	try {
		const saved = JSON.parse(localStorage.getItem(key));
		if (Array.isArray(saved)) pending = saved.filter((id) => typeof id === "string");
	} catch {
		// Events can still be sent to the server with storage disabled.
	}
	const persist = () => {
		try {
			if (pending.length) localStorage.setItem(key, JSON.stringify(pending));
			else localStorage.removeItem(key);
		} catch {
			// Keep the queue in memory for the current page.
		}
	};
	let inFlight = null;
	const flush = () => {
		if (inFlight) return inFlight;
		if (!pending.length) return Promise.resolve(true);
		inFlight = (async () => {
			while (pending.length) {
				const action = await send(pending[0]);
				pending.shift();
				if (action === "cancelled" || action === "missing") pending = [];
				persist();
				onAction(action);
				if (action === "cancelled" || action === "missing") return false;
			}
			return true;
		})().catch((error) => {
			onError(error);
			return false;
		}).finally(() => { inFlight = null; });
		return inFlight;
	};
	return {
		flush,
		record(eventId) {
			pending.push(eventId);
			persist();
			return flush();
		},
	};
}

export function keepExamScreenAwake() {
	if (!navigator.wakeLock) return undefined;
	let disposed = false;
	let pending = false;
	let lock;
	const acquire = async () => {
		if (disposed || pending || document.hidden || (lock && !lock.released)) return;
		pending = true;
		try {
			const requested = await navigator.wakeLock.request("screen");
			if (disposed || document.hidden) await requested.release();
			else lock = requested;
		} catch {
			// The system can deny a wake lock, for example in battery saver mode.
		} finally {
			pending = false;
		}
	};
	void acquire();
	document.addEventListener("visibilitychange", acquire);
	return () => {
		disposed = true;
		document.removeEventListener("visibilitychange", acquire);
		if (lock && !lock.released) void lock.release().catch(() => {});
	};
}
