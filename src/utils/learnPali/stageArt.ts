/**
 * Inline botanical SVGs for the seven growth stages:
 * seed (0) → sprout (1) → leaf (2) → bud (3) → blossom (4) → fruit (5) → evergreen (6).
 * Unplanted seeds render a quiet resting seed in soil. Nothing ever wilts or dies.
 */
export function plantStageSvg(stage: number, planted: boolean): string {
	const s = Math.max(0, Math.min(6, Math.floor(stage)));
	const soil = `<ellipse cx="32" cy="52" rx="18" ry="5.5" fill="var(--lp-soil)" opacity="${planted ? "0.42" : "0.24"}"/>`;
	if (!planted) {
		return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 36c-5 0-8 4-8 8.2 0 4.3 3.6 7.3 8 7.3s8-3 8-7.3C40 40 37 36 32 36Z" fill="var(--lp-soil)" opacity="0.55" stroke="var(--lp-soil)" stroke-width="1.5"/></svg>`;
	}
	if (s === 0) {
		return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 34c-5.5 0-9 4.5-9 9.2 0 4.8 4 8.3 9 8.3s9-3.5 9-8.3C41 38.5 37.5 34 32 34Z" fill="var(--lp-soil)" stroke="var(--lp-accent)" stroke-width="1.6"/><path d="M32 36v13" stroke="var(--lp-card)" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/></svg>`;
	}
	if (s === 1) {
		return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 51V33" stroke="var(--lp-accent)" stroke-width="3" stroke-linecap="round"/><path d="M32 36c-8-1-12-7-11-12 6 0 11 4 11 12Z" fill="var(--lp-accent)"/><path d="M32 34c8-1 12-7 11-12-6 0-11 4-11 12Z" fill="var(--lp-accent)" opacity="0.82"/></svg>`;
	}
	if (s === 2) {
		return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 51V24" stroke="var(--lp-accent)" stroke-width="3" stroke-linecap="round"/><path d="M32 41c-10-1-15-8-14-14 8 0 14 5 14 14Z" fill="var(--lp-accent)"/><path d="M32 37c10-1 15-8 14-14-8 0-14 5-14 14Z" fill="var(--lp-accent)" opacity="0.85"/><path d="M32 28c-6-4-7-11-2-16 5 5 6 12 2 16Z" fill="var(--lp-accent)" opacity="0.95"/></svg>`;
	}
	if (s === 3) {
		return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 51V24" stroke="var(--lp-accent)" stroke-width="3" stroke-linecap="round"/><path d="M32 42c-10-1-15-8-14-14 8 0 14 5 14 14Z" fill="var(--lp-accent)"/><path d="M32 39c10-1 15-8 14-14-8 0-14 5-14 14Z" fill="var(--lp-accent)" opacity="0.85"/><path d="M32 10c-6 6-7 13 0 18 7-5 6-12 0-18Z" fill="var(--lp-gold)" stroke="var(--lp-accent)" stroke-width="1.4"/></svg>`;
	}
	if (s === 4) {
		return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 51V28" stroke="var(--lp-accent)" stroke-width="3" stroke-linecap="round"/><path d="M32 43c-10-1-14-7-13-13 7 0 13 4 13 13Z" fill="var(--lp-accent)"/><path d="M32 41c10-1 14-7 13-13-7 0-13 4-13 13Z" fill="var(--lp-accent)" opacity="0.84"/><circle cx="32" cy="14" r="6" fill="var(--lp-gold)" opacity="0.88"/><circle cx="23" cy="21" r="6" fill="var(--lp-gold)" opacity="0.72"/><circle cx="41" cy="21" r="6" fill="var(--lp-gold)" opacity="0.72"/><circle cx="26" cy="29" r="5.5" fill="var(--lp-gold)" opacity="0.65"/><circle cx="38" cy="29" r="5.5" fill="var(--lp-gold)" opacity="0.65"/><circle cx="32" cy="22" r="5.2" fill="var(--lp-card)" stroke="var(--lp-gold)" stroke-width="1.6"/></svg>`;
	}
	if (s === 5) {
		return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 51V26" stroke="var(--lp-accent)" stroke-width="3.2" stroke-linecap="round"/><path d="M32 39c-11-1-16-8-15-14 8 0 15 5 15 14Z" fill="var(--lp-accent)"/><path d="M32 37c11-1 16-8 15-14-8 0-15 5-15 14Z" fill="var(--lp-accent)" opacity="0.84"/><circle cx="24" cy="23" r="6.5" fill="var(--lp-gold)"/><circle cx="40" cy="24" r="6.5" fill="var(--lp-rust)" opacity="0.88"/><circle cx="32" cy="15" r="7" fill="var(--lp-gold)" stroke="var(--lp-rust)" stroke-width="1.2"/></svg>`;
	}
	return `<svg viewBox="0 0 64 64" fill="none" aria-hidden="true">${soil}<path d="M32 52V36" stroke="var(--lp-soil)" stroke-width="4.5" stroke-linecap="round"/><circle cx="32" cy="24" r="14" fill="var(--lp-accent)"/><circle cx="20" cy="30" r="10" fill="var(--lp-accent)" opacity="0.9"/><circle cx="44" cy="30" r="10" fill="var(--lp-accent)" opacity="0.9"/><circle cx="26" cy="20" r="3" fill="var(--lp-gold)" opacity="0.9"/><circle cx="38" cy="25" r="2.6" fill="var(--lp-gold)" opacity="0.85"/><circle cx="31" cy="31" r="2.4" fill="var(--lp-gold)" opacity="0.8"/></svg>`;
}
