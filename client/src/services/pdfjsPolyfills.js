// PDF.js 6 and MathLive use newer JavaScript APIs than some iOS Safari
// versions provide. Install fallbacks before loading the app or PDF worker.
export const installPdfJsPolyfills = () => {
	const defineMethod = (prototype, name, value) => {
		if (typeof prototype[name] === "function") return;
		Object.defineProperty(prototype, name, {
			configurable: true,
			writable: true,
			value,
		});
	};

	const at = function at(index) {
		if (this === null || this === undefined) {
			throw new TypeError("Array.prototype.at called on null or undefined");
		}
		const object = Object(this);
		const length = Math.min(Math.max(Math.floor(Number(object.length)) || 0, 0), Number.MAX_SAFE_INTEGER);
		const number = +index;
		const relativeIndex = Number.isNaN(number) ? 0 : Math.trunc(number);
		const actualIndex = relativeIndex < 0 ? length + relativeIndex : relativeIndex;
		return actualIndex >= 0 && actualIndex < length ? object[actualIndex] : undefined;
	};
	const findLast = function findLast(callback, thisArg) {
		if (this === null || this === undefined) throw new TypeError("Array.prototype.findLast called on null or undefined");
		if (typeof callback !== "function") throw new TypeError("callback must be a function");
		const object = Object(this);
		const length = Math.min(Math.max(Math.floor(Number(object.length)) || 0, 0), Number.MAX_SAFE_INTEGER);
		for (let index = length - 1; index >= 0; index -= 1) {
			const value = object[index];
			if (callback.call(thisArg, value, index, object)) return value;
		}
		return undefined;
	};
	const findLastIndex = function findLastIndex(callback, thisArg) {
		if (this === null || this === undefined) throw new TypeError("Array.prototype.findLastIndex called on null or undefined");
		if (typeof callback !== "function") throw new TypeError("callback must be a function");
		const object = Object(this);
		const length = Math.min(Math.max(Math.floor(Number(object.length)) || 0, 0), Number.MAX_SAFE_INTEGER);
		for (let index = length - 1; index >= 0; index -= 1) {
			if (callback.call(thisArg, object[index], index, object)) return index;
		}
		return -1;
	};

	const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
	for (const prototype of [Array.prototype, String.prototype, typedArrayPrototype]) {
		defineMethod(prototype, "at", at);
		defineMethod(prototype, "findLast", findLast);
		defineMethod(prototype, "findLastIndex", findLastIndex);
	}

	if (typeof Promise.withResolvers !== "function") {
		Object.defineProperty(Promise, "withResolvers", {
			configurable: true,
			writable: true,
			value: function withResolvers() {
				let resolve;
				let reject;
				const promise = new this((resolvePromise, rejectPromise) => {
					resolve = resolvePromise;
					reject = rejectPromise;
				});
				return { promise, resolve, reject };
			},
		});
	}

	if (typeof Promise.try !== "function") {
		Object.defineProperty(Promise, "try", {
			configurable: true,
			writable: true,
			value: function tryCallback(callback, ...args) {
				const PromiseConstructor = this;
				return new PromiseConstructor((resolve, reject) => {
					try {
						resolve(callback(...args));
					} catch (error) {
						reject(error);
					}
				});
			},
		});
	}

	if (typeof Map.prototype.getOrInsertComputed !== "function") {
		Object.defineProperty(Map.prototype, "getOrInsertComputed", {
			configurable: true,
			writable: true,
			value: function getOrInsertComputed(key, callback) {
				if (this.has(key)) return this.get(key);
				const value = callback(key, this);
				this.set(key, value);
				return value;
			},
		});
	}

	if (typeof Object.hasOwn !== "function") {
		Object.defineProperty(Object, "hasOwn", {
			configurable: true,
			writable: true,
			value: (object, property) => {
				if (object === null || object === undefined) {
					throw new TypeError("Object.hasOwn called on null or undefined");
				}
				return Object.prototype.hasOwnProperty.call(object, property);
			},
		});
	}
};

installPdfJsPolyfills();
