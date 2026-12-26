import assert from "node:assert/strict";
import { it, mock } from "node:test";
import { scheduleOfflineSetup } from "./scheduleOfflineSetup";

function makePage(pathname = "/sn5.2", controlled = false, standalone = false) {
	return Object.assign(new EventTarget(), {
		document: { readyState: "complete" },
		location: { pathname },
		navigator: { serviceWorker: { controller: controlled ? {} : null } },
		matchMedia: () => ({ matches: standalone }),
	}) as unknown as Window;
}

it("skips passive visits and starts only once after engagement", () => {
	for (const event of ["scroll", "pointerdown", "keydown", "click"]) {
		const page = makePage();
		const start = mock.fn();
		scheduleOfflineSetup(start, page);
		page.dispatchEvent(new Event("load"));
		assert.equal(start.mock.callCount(), 0);
		page.dispatchEvent(new Event(event));
		page.dispatchEvent(new Event("click"));
		assert.equal(start.mock.callCount(), 1);
	}
});

it("remembers engagement before load without starting early", () => {
	const page = makePage();
	Object.assign(page.document, { readyState: "interactive" });
	const start = mock.fn();
	scheduleOfflineSetup(start, page);
	page.dispatchEvent(new Event("scroll"));
	page.dispatchEvent(new Event("keydown"));
	assert.equal(start.mock.callCount(), 0);
	page.dispatchEvent(new Event("load"));
	assert.equal(start.mock.callCount(), 1);
});

it("does not gate offline access, installed apps or existing workers", () => {
	for (const page of [
		makePage("/offline"),
		makePage("/offline/"),
		makePage("/", true),
		makePage("/", false, true),
	]) {
		const start = mock.fn();
		scheduleOfflineSetup(start, page);
		assert.equal(start.mock.callCount(), 1);
	}
});
