import { installPdfJsPolyfills } from "./pdfjsPolyfills";

let pdfjsPromise;

export const loadPdfJs = () => {
	installPdfJsPolyfills();
	pdfjsPromise ??= import("pdfjs-dist");
	return pdfjsPromise;
};
