/**
 * The drawer's two short forms: Spot an error, for a word we have, and Ask
 * for a word, for one we don't. Both file through /api/report-issue.
 */
import {
	NOTE_KIND,
	NOTE_LICENSE,
	NOTE_LICENSE_URL,
	REPORT_ABOUT,
	hasOwnWording,
	parsePadadipaNote,
	type PadadipaNote,
} from "./note";
import { esc } from "./views";

type Draft = Partial<PadadipaNote> & { open?: boolean };

/** What the reader can point at: the parts of the entry they were reading. */
export type EntryPart = {
	title: string;
	items: { name: string; tag: string; quote?: string }[];
};

export type ReportOn = {
	word: string;
	passage: string;
	line: string;
	shown: string;
	parts: EntryPart[];
};

export type AskOn = { word: string; where: string; suggest?: boolean };

/** Kept until sent, so closing the drawer by mistake loses nothing. */
const drafts = new Map<string, Draft>();
function draftFor(key: string, start: () => Draft): Draft {
	if (!drafts.has(key)) drafts.set(key, start());
	return drafts.get(key)!;
}

function ending(button: string): string {
	return `
		<label class="pd-agree" hidden><input type="checkbox" name="agreed"><span>I wrote this myself, and I agree to publish it under <a href="${NOTE_LICENSE_URL}" target="_blank" rel="noopener license">${NOTE_LICENSE}</a>.</span></label>
		<label class="pd-field"><span>Your name (optional)</span><input type="text" name="name" maxlength="80" autocomplete="name"><small>We may use it to credit you.</small></label>
		<input class="pd-trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
		<p class="pd-error" role="alert" hidden></p>
		<div class="pd-send"><button type="submit" class="pd-big">${button}</button><span>Your note will be public on GitHub, so please leave out anything private. You don’t need an account.</span></div>`;
}

/** Wires what both forms share: drafts, the agreement, sending, and the end. */
function wire(
	box: HTMLElement,
	draft: Draft,
	key: string,
	note: () => Record<string, unknown>,
	leave: () => void,
) {
	const form = box.querySelector("form")!;
	const agree = box.querySelector<HTMLElement>(".pd-agree")!;
	const error = box.querySelector<HTMLElement>(".pd-error")!;
	const button = box.querySelector<HTMLButtonElement>("[type=submit]")!;
	const wordsOf = () =>
		note() as Pick<PadadipaNote, "text" | "meaning" | "example" | "related">;
	const refresh = () => {
		agree.hidden = !hasOwnWording(wordsOf());
	};
	const complain = (html: string) => {
		error.innerHTML = html;
		error.hidden = false;
		error.scrollIntoView({ block: "nearest" });
	};

	for (const field of form.querySelectorAll<
		HTMLInputElement | HTMLTextAreaElement
	>(".pd-field input, .pd-field textarea")) {
		const name = field.name as keyof Draft;
		field.value = (draft[name] as string | undefined) ?? "";
	}
	form.addEventListener("input", (e) => {
		const field = e.target as HTMLInputElement;
		if (field.name === "agreed") draft.agreed = field.checked;
		else if (field.closest(".pd-field"))
			(draft as Record<string, unknown>)[field.name] = field.value;
		error.hidden = true;
		refresh();
	});
	refresh();
	const agreeBox = agree.querySelector("input")!;
	agreeBox.checked = !!draft.agreed;

	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		if (button.disabled) return;
		const body = note();
		const checked = parsePadadipaNote(body);
		if (!checked.ok) {
			complain(esc(checked.error));
			if (!agree.hidden && !agreeBox.checked) agreeBox.focus();
			return;
		}
		button.disabled = true;
		const label = button.textContent;
		button.textContent = "Sending…";
		let result: { success?: boolean; error?: string; issueUrl?: string } = {};
		try {
			const response = await fetch("/api/report-issue", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					kind: NOTE_KIND,
					note: body,
					pageUrl: window.location.href,
					website: form.querySelector<HTMLInputElement>(".pd-trap")!.value,
				}),
			});
			result = await response.json();
			if (!response.ok) result.success = false;
		} catch {
			result = {
				success: false,
				error: "Please check your connection and try again.",
			};
		}
		button.disabled = false;
		button.textContent = label;
		if (!result.success) {
			complain(
				`<b>Nothing was sent.</b> ${esc(result.error || "Please try again later.")} What you wrote is still here.`,
			);
			return;
		}
		drafts.delete(key);
		const url = /^https:\/\/github\.com\//.test(result.issueUrl ?? "")
			? result.issueUrl!
			: "";
		box.innerHTML = `<div class="pd-sent"><p tabindex="-1"><b>Thank you. Your note is with us.</b></p>${url ? `<p>You can <a href="${esc(url)}" target="_blank" rel="noopener">follow it on GitHub</a>. Keep this link if you’d like to see what comes of it.</p>` : ""}<p class="pd-actions"><button type="button" class="pd-big">Done</button></p></div>`;
		box.querySelector("button")!.addEventListener("click", leave);
		box.querySelector<HTMLElement>("[tabindex]")!.focus({ preventScroll: true });
	});
}

export function reportForm(on: ReportOn, leave: () => void): HTMLElement {
	const key = `report|${on.word}|${on.passage}|${on.line}`;
	const ticked = new Set<string>(drafts.get(key)?.ticked ?? []);
	const draft = draftFor(key, () => ({ about: "wrong" }));
	const question = () =>
		(REPORT_ABOUT.find(([k]) => k === draft.about) ?? REPORT_ABOUT[0])[2];
	const box = document.createElement("div");
	box.className = "pd-formbox";
	box.innerHTML = `<form novalidate>
		<p class="pd-on">${on.passage ? `<b>${esc(on.passage)}</b> ` : ""}${on.line ? `<span lang="pi">${esc(on.line)}</span>` : on.passage ? "" : "The overall meaning, without a passage."}</p>
		${
			on.parts.length
				? `<details class="pd-saw"${draft.open ? " open" : ""}><summary><span class="when-shut">Show more of this entry</span><span class="when-open">Show less of this entry</span><b class="pd-ticked"></b></summary><div><p>Tick anything your note is about.</p>${on.parts
						.map(
							(part) =>
								`<h4>${esc(part.title)}</h4>${part.items
									.map(
										(item) =>
											`<label class="pd-tick"><input type="checkbox" name="ticked" value="${esc(item.tag)}"${ticked.has(item.tag) ? " checked" : ""}><span>${esc(item.name)}${item.quote ? `<small>${esc(item.quote)}</small>` : ""}</span></label>`,
									)
									.join("")}`,
						)
						.join("")}</div></details>`
				: ""
		}
		<fieldset><legend>What should change?</legend>${REPORT_ABOUT.map(([k, name]) => `<label><input type="radio" name="about" value="${k}"${k === draft.about ? " checked" : ""}><span>${name}</span></label>`).join("")}</fieldset>
		<label class="pd-field"><span>${question()}</span><textarea rows="3" name="text" maxlength="2000"></textarea></label>
		${ending("Send report")}</form>`;
	const saw = box.querySelector<HTMLDetailsElement>(".pd-saw");
	const tally = () => {
		const el = box.querySelector(".pd-ticked");
		if (el) el.textContent = ticked.size ? `${ticked.size} ticked` : "";
		draft.ticked = [...ticked];
	};
	tally();
	saw?.addEventListener("toggle", () => {
		draft.open = saw.open;
	});
	box.addEventListener("input", (e) => {
		const field = e.target as HTMLInputElement;
		if (field.name === "ticked") {
			if (field.checked) ticked.add(field.value);
			else ticked.delete(field.value);
			tally();
		} else if (field.name === "about") {
			draft.about = field.value;
			box.querySelector(".pd-field span")!.textContent = question();
		}
	});
	wire(
		box,
		draft,
		key,
		() => ({
			type: "report",
			word: on.word,
			passage: on.passage,
			line: on.line,
			shown: on.shown,
			about: draft.about,
			ticked: [...ticked],
			text: draft.text ?? "",
			name: draft.name ?? "",
			agreed: !!draft.agreed,
		}),
		leave,
	);
	return box;
}

export function askForm(on: AskOn, leave: () => void): HTMLElement {
	const key = `ask|${on.word}`;
	const draft = draftFor(key, () => ({ word: on.word, where: on.where }));
	if (on.suggest) draft.open = true;
	const field = (name: string, label: string, hint = "", rows = 0) =>
		`<label class="pd-field"><span>${label}</span>${
			rows
				? `<textarea rows="${rows}" name="${name}" maxlength="2000"></textarea>`
				: `<input type="text" name="${name}" maxlength="${name === "word" ? 80 : 300}" placeholder="${hint}" autocomplete="off"${name === "word" || name === "related" ? ` autocapitalize="off" spellcheck="false"` : ""}>`
		}</label>`;
	const box = document.createElement("div");
	box.className = "pd-formbox";
	box.innerHTML = `<form novalidate>
		${field("word", "The word", "As you saw it, accents or not")}
		${field("where", "Where did you meet it?", "A discourse, or a few words around it")}
		<details class="pd-saw"${draft.open ? " open" : ""}><summary><span class="when-shut">Suggest its entry</span><span class="when-open">Leave the entry to us</span></summary><div><p>Fill in any of these. What you know is enough.</p>${field("meaning", "What does it mean?", "", 2)}${field("example", "A passage that shows it", "Such as MN 22")}${field("related", "Related words", "Separate them with commas")}</div></details>
		${ending("Send request")}</form>`;
	const saw = box.querySelector<HTMLDetailsElement>(".pd-saw")!;
	const button = box.querySelector("[type=submit]")!;
	const label = () => {
		button.textContent = saw.open ? "Send suggestion" : "Send request";
	};
	label();
	wire(
		box,
		draft,
		key,
		() => ({
			type: "word",
			word: draft.word ?? "",
			where: draft.where ?? "",
			// A closed suggestion isn't sent.
			meaning: saw.open ? (draft.meaning ?? "") : "",
			example: saw.open ? (draft.example ?? "") : "",
			related: saw.open ? (draft.related ?? "") : "",
			name: draft.name ?? "",
			agreed: !!draft.agreed,
		}),
		leave,
	);
	saw.addEventListener("toggle", () => {
		draft.open = saw.open;
		label();
		// Show or hide the agreement with what is sent.
		saw.dispatchEvent(new Event("input", { bubbles: true }));
	});
	return box;
}
