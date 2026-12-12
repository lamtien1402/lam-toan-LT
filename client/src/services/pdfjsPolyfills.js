// PDF.js 6 uses newer JavaScript APIs than some iOS Safari versions provide.
// Install small compatibility fallbacks before loading PDF.js in either the
// main thread or its worker.
export const installPdfJsPolyfills = () => {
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
