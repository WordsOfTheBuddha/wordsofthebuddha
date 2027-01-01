/** Small helpers that build the course's elements. */
export type Child = Node | string;

export function make<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	className: string,
	...children: Child[]
): HTMLElementTagNameMap[K] {
	const node = document.createElement(tag);
	if (className) node.className = className;
	node.append(...children);
	return node;
}

export function button(label: Child | Child[], className: string, onClick: () => void): HTMLButtonElement {
	const node = make("button", className, ...(Array.isArray(label) ? label : [label]));
	node.type = "button";
	node.addEventListener("click", onClick);
	return node;
}
