// Module pages (Application Hub): a banner over each module's workspace and
// dashboard, with the module's icon and "New" buttons; under the workspace,
// "Reports & Masters" cards built from the module's sidebar (every link the
// user may open, grouped by the sidebar's sections) and the module's recent
// activity.
//
// Frappe still renders the workspace (its blocks, links, number cards and
// charts, with their permissions) and the dashboard. This only adds elements
// around them and marks the page so CSS can arrange it: number cards first
// and charts only on the module's Dashboard when it has one. The workspace's
// own link cards always show; the sidebar cards add only the links those do
// not already have, so an edited workspace is never overridden. In the workspace
// editor (.edit-mode) the additions are hidden and every block shows.
//
// Data comes from frappe.boot.module_sidebars (v17, per user and permission
// filtered); without it (v16) the banner shows the title only.

/**
 * The link cards the workspace itself shows (from Frappe's loaded page data):
 * whether it has any, and every "<type>:<name>" they link to. null while the
 * workspace has not loaded this page yet.
 */
export function workspaceLinks(ws, name) {
	if (!ws || !ws._page || ws._page.name !== name || !ws.pages || !ws.pages[name]) return null;
	let placed = null;
	try {
		const blocks = JSON.parse(ws._page.content || "[]");
		placed = new Set(blocks.filter((b) => b && b.type === "card").map((b) => b.data && b.data.card_name));
	} catch (e) {
		placed = null;
	}
	const data = ws.pages[name];
	const cards = ((data.cards && data.cards.items) || []).filter((c) => !placed || placed.has(c.label));
	return {
		hasCards: cards.length > 0,
		links: new Set(cards.flatMap((c) => (c.links || []).filter((l) => l.link_to).map((l) => `${l.link_type}:${l.link_to}`))),
	};
}

import { appIcon, iconKeyFor, svg } from "../../home/icons.js";
import { CATEGORIES } from "../../home/categories.js";

const RECENT_API = "erpnext_ui.api.module.get_recent_activity";

// Translated where shown.
const SUBTITLES = {
	Accounting: "Ledgers, journals, payments and closing",
	Accounts: "Ledgers, journals, payments and closing",
	Invoicing: "Sales and purchase invoices, payments and receivables",
	"Financial Reports": "Statements, ledgers and analysis",
	Assets: "Fixed assets, depreciation and maintenance",
	Selling: "Customers, quotations and sales orders",
	CRM: "Leads, opportunities and contacts",
	Support: "Issues, warranty claims and service levels",
	Website: "Web pages, blog and portal",
	Buying: "Suppliers, requests and purchase orders",
	Stock: "Items, warehouses and stock movements",
	Manufacturing: "BOMs, work orders and production",
	Quality: "Inspections, goals and non-conformance",
	Projects: "Projects, tasks and time",
	Users: "Users, roles and permissions",
	Build: "DocTypes, forms, reports and customisation",
	Integrations: "Connected services and webhooks",
	Printing: "Print formats and letter heads",
	Email: "Email accounts, templates and notifications",
	Automation: "Assignment rules, auto repeat and scheduled jobs",
	System: "System settings, logs and background jobs",
};

/**
 * The two "New …" buttons on each module's banner: the documents that module
 * is mostly used to make (invoices where the module has them). Keyed by the
 * workspace / module title; a module not listed falls back to the first
 * creatable documents of its sidebar. Only documents the user may create show.
 */
export const MODULE_CREATE = {
	Accounting: ["Sales Invoice", "Purchase Invoice"],
	Accounts: ["Sales Invoice", "Purchase Invoice"],
	Invoicing: ["Sales Invoice", "Purchase Invoice"],
	Payments: ["Payment Entry", "Payment Request"],
	"Financial Reports": ["Journal Entry", "Payment Entry"],
	Selling: ["Sales Invoice", "Sales Order"],
	Buying: ["Purchase Invoice", "Purchase Order"],
	Stock: ["Delivery Note", "Purchase Receipt"],
	CRM: ["Quotation", "Opportunity"],
	Assets: ["Asset", "Asset Repair"],
	Manufacturing: ["Work Order", "BOM"],
	Quality: ["Quality Inspection", "Non Conformance"],
	Projects: ["Project", "Timesheet"],
	Support: ["Issue", "Warranty Claim"],
	Hotel: ["Hotel Reservation", "Hotel Payment Transaction"],
	"Edcons Foundry": ["Production Entry", "Rejection Report"],
	"Shop Floor": ["Production Entry", "Furnace Heat"],
	"ERPNext Settings": ["Company", "User"],
	Home: ["Sales Invoice", "Purchase Invoice"],
	Users: ["User", "Role"],
	Website: ["Web Page", "Blog Post"],
	Email: ["Email Account", "Email Template"],
	Printing: ["Print Format", "Letter Head"],
	Automation: ["Assignment Rule", "Auto Repeat"],
	Build: ["DocType", "Report"],
	Integrations: ["Webhook", "Connected App"],
	System: ["System Settings", "Scheduled Job Type"],
};

/** Up to two documents the banner offers to create for a module. */
export function moduleCreate(title, info, canCreate = () => true) {
	const preferred = (MODULE_CREATE[title] || []).filter((d) => canCreate(d));
	const fallback = (info && info.create) || [];
	return [...new Set([...preferred, ...fallback])].slice(0, 2);
}

const esc = (v) => (typeof frappe !== "undefined" ? frappe.utils.escape_html(v == null ? "" : String(v)) : String(v));

function categoryOf(name) {
	const hit = CATEGORIES.find(([, , names]) => names.includes(name));
	return hit ? hit[0] : "more";
}

/** The module sidebar that owns a workspace or a dashboard. */
export function findShell(sidebars, { workspace, dashboard }) {
	const entries = Object.values(sidebars || {});
	return (
		entries.find((s) =>
			(s.items || []).some((i) =>
				workspace
					? i.link_type === "Workspace" && i.link_to === workspace
					: i.link_type === "Dashboard" && i.link_to === dashboard
			)
		) ||
		(workspace ? entries.find((s) => (s.workspaces || []).includes(workspace) || s.name === workspace) : null) ||
		null
	);
}

/** What the banner shows for one module sidebar. */
export function shellInfo(shell, canCreate = () => true) {
	if (!shell) return { dashboard: null, home: null, create: [], doctypes: [], sections: [] };
	const items = (shell.items || []).filter((i) => i && i.type !== "Section Break");
	const dash = items.find((i) => i.link_type === "Dashboard" && i.link_to);
	const home = items.find((i) => i.link_type === "Workspace" && i.link_to);
	const doctypes = [...new Set(items.filter((i) => i.link_type === "DocType" && i.link_to).map((i) => i.link_to))];
	return {
		dashboard: dash ? dash.link_to : null,
		home: home ? home.link_to : null,
		doctypes,
		create: doctypes.filter((d) => canCreate(d)).slice(0, 2),
		sections: linkSections(shell),
	};
}

/**
 * The sidebar's links as cards: top-level links under the module's own
 * name, then one card per section. The module's home and dashboard are left
 * out (the banner and the sidebar lead there).
 */
export function linkSections(shell) {
	if (!shell) return [];
	const main = { label: shell.label || shell.name, items: [] };
	const sections = [main];
	let current = main;
	for (const item of shell.items || []) {
		if (!item) continue;
		if (item.type === "Section Break") {
			current = { label: item.label || "", items: [] };
			sections.push(current);
			continue;
		}
		if (item.type !== "Link" || !item.link_to || ["Workspace", "Dashboard"].includes(item.link_type)) continue;
		(item.child || current === main ? current : main).items.push(item);
	}
	return sections.filter((s) => s.items.length);
}

export class ModulePage {
	constructor({ doc, logger }) {
		this.doc = doc;
		this.logger = logger;
		this.seq = 0;
	}

	/** Frappe's "page-change" fires on every navigation, between workspaces too. */
	install(adapter) {
		if (this.installed) return;
		this.installed = true;
		if (adapter && typeof adapter.addRouteListener === "function") adapter.addRouteListener(() => this.schedule());
		this.doc.addEventListener("click", (e) => this.onClick(e));
		this.schedule();
	}

	active() {
		return this.doc.documentElement.getAttribute("data-ui-shell-home") === "hub";
	}

	/** Workspace pages render after the route changes; retry until the container exists. */
	schedule() {
		const token = ++this.seq;
		let tries = 0;
		const run = () => {
			if (token !== this.seq) return;
			let done = false;
			try {
				done = this.refresh(tries >= 30);
			} catch (e) {
				this.logger && this.logger.error("module page refresh failed", e);
				done = true;
			}
			if (!done && tries++ < 30) setTimeout(run, 100);
		};
		setTimeout(run, 0);
	}

	route() {
		// get_route() can be null while Frappe is still routing (seen on 16.24).
		const route = typeof frappe !== "undefined" && typeof frappe.get_route === "function" ? frappe.get_route() : null;
		return Array.isArray(route) ? route : [];
	}

	/** Returns true once the page was handled (or needs nothing); `last` = stop waiting for data. */
	refresh(last = false) {
		const route = this.route();
		const kind = route[0] === "Workspaces" ? "home" : route[0] === "dashboard-view" ? "dashboard" : null;
		if (!kind) return true;
		const wrapper = this.doc.querySelector(
			kind === "home" ? '.page-container[data-page-route="Workspaces"]' : '.page-container[data-page-route="dashboard-view"]'
		);
		const host = wrapper && wrapper.querySelector(kind === "home" ? ".editor-js-container" : ".layout-main-section");
		if (!host) return false;
		if (!this.active()) {
			this.clear(wrapper);
			return true;
		}
		const name = route[route.length - 1];
		if (!name) return true;
		const sidebars = (frappe.boot && frappe.boot.module_sidebars) || {};
		const shell = findShell(sidebars, kind === "home" ? { workspace: name } : { dashboard: name });
		if (kind === "dashboard" && !shell) {
			this.clear(wrapper);
			return true;
		}
		const canCreate = (d) => {
			try {
				return frappe.model.can_create(d);
			} catch (e) {
				return false;
			}
		};
		const info = shellInfo(shell, canCreate);
		const title = kind === "home" ? name : (shell && (shell.label || shell.name)) || name;
		wrapper.setAttribute("data-eui-module", kind);
		wrapper.toggleAttribute("data-eui-has-dashboard", Boolean(info.dashboard));
		this.banner(host, { kind, title, info, key: `${kind}:${name}`, create: moduleCreate(title, info, canCreate) });
		this.countNumbers(host, wrapper);
		setTimeout(() => this.countNumbers(host, wrapper), 400);
		if (kind === "home") {
			const own = workspaceLinks(frappe.workspace, name);
			if (!own && !last) return false;
			this.links(host, wrapper, { shell, info, key: name, own: own || { hasCards: false, links: new Set() } });
			this.recent(host, { module: (shell && shell.module) || null, title, info, key: name });
		} else {
			this.removeRecent(host);
		}
		return true;
	}

	/** How many number cards lead the page (1-4), so CSS can share their row evenly. */
	countNumbers(host, wrapper) {
		if (!wrapper.hasAttribute("data-eui-module")) return;
		const n = host.querySelectorAll(".codex-editor__redactor > .ce-block .number-widget-box").length;
		wrapper.setAttribute("data-eui-numbers", String(Math.min(n, 4)));
	}

	clear(wrapper) {
		if (!wrapper) return;
		wrapper.removeAttribute("data-eui-module");
		wrapper.removeAttribute("data-eui-has-dashboard");
		wrapper.removeAttribute("data-eui-numbers");
		wrapper.querySelectorAll(".eui-mod-banner, .eui-mod-links, .eui-mod-recent").forEach((el) => el.remove());
	}

	banner(host, { kind, title, info, key, create }) {
		let el = host.querySelector(":scope > .eui-mod-banner");
		const signature = `${key}|${create.join(",")}`;
		if (el && el.getAttribute("data-key") === signature) return;
		if (!el) {
			el = this.doc.createElement("section");
			el.className = "eui-mod-banner";
			host.insertBefore(el, host.firstChild);
		}
		el.setAttribute("data-key", signature);
		if (!create.length) {
			el.remove();
			return;
		}
		el.innerHTML = `<div class="eui-mod-actions">${create
			.map(
				(d, i) =>
					`<button type="button" class="eui-mod-btn${i === 0 ? " is-primary" : ""}" data-eui-mod-new="${esc(d)}">${svg(
						"plus",
						"eui-ico is-xs"
					)}<span>${esc(__("New {0}", [__(d)]))}</span></button>`
			)
			.join("")}</div>`;
	}

	itemRoute(item, shell) {
		const ui = frappe.ui && frappe.ui.sidebar_item;
		let route = null;
		try {
			if (ui && typeof ui.get_route === "function") route = ui.get_route(item, false, shell && shell.name);
		} catch (e) {
			route = null;
		}
		if (!route) {
			try {
				route = frappe.utils.generate_route({ type: item.link_type, name: item.link_to, is_query_report: item.link_type === "Report" ? 1 : 0 });
			} catch (e) {
				route = null;
			}
		}
		return route;
	}

	/** The sidebar's links the workspace does not show yet, as cards after its blocks. */
	links(host, wrapper, { shell, info, key, own }) {
		let el = host.querySelector(".eui-mod-links");
		const sections = info.sections
			.map((s) => ({
				...s,
				items: s.items
					.filter((i) => !own.links.has(`${i.link_type}:${i.link_to}`))
					.map((i) => ({ item: i, href: this.itemRoute(i, shell) }))
					.filter((x) => x.href),
			}))
			.filter((s) => s.items.length);
		if (!sections.length) {
			if (el) el.remove();
			return;
		}
		if (!el) {
			el = this.doc.createElement("section");
			el.className = "eui-mod-links";
		}
		this.placeLinks(host, el);
		// Number cards and the editor's blocks can render a moment later; place again then.
		[250, 800, 2000].forEach((ms) => setTimeout(() => el.isConnected && this.placeLinks(host, el), ms));
		const signature = `${key}|${own.hasCards ? 1 : 0}|${sections.map((s) => s.items.length).join(",")}`;
		if (el.getAttribute("data-key") === signature) return;
		el.setAttribute("data-key", signature);
		const kindIcon = { DocType: "invoice", Report: "report", Page: "app", URL: "open" };
		el.innerHTML = `${own.hasCards ? "" : `<h3 class="eui-mod-links-title">${esc(__("Reports & Masters"))}</h3>`}<p class="eui-mod-links-note">${esc(
			__("These cards come from the module's sidebar. Edit the sidebar to change them, or add your own cards to this workspace.")
		)}</p><div class="eui-mod-links-grid">${sections
			.map(
				(s) => `<section class="eui-mod-card"><header><h4>${esc(__(s.label))}</h4><span>${s.items.length}</span></header><ul>${s.items
					.map(
						({ item, href }) =>
							`<li><a href="${esc(href)}"${item.open_in_new_tab ? ' target="_blank" rel="noopener"' : ""}>${svg(
								kindIcon[item.link_type] || "app",
								"eui-ico is-sm"
							)}<span>${esc(__(item.label || item.link_to))}</span>${svg("open", "eui-ico is-xs eui-mod-go")}</a></li>`
					)
					.join("")}</ul></section>`
			)
			.join("")}</div>`;
	}

	/**
	 * Puts the sidebar cards inside the workspace's block area, right after
	 * the number cards (which CSS orders first), so the key figures always
	 * lead the page. Before the editor exists they wait above it.
	 */
	placeLinks(host, el) {
		const editor = host.querySelector(":scope > #editorjs");
		const redactor = editor && editor.querySelector(".codex-editor__redactor");
		if (!redactor) {
			if (editor && editor.previousSibling !== el) host.insertBefore(el, editor);
			else if (!editor && el.parentNode !== host) host.appendChild(el);
			return;
		}
		const numbers = Array.from(redactor.querySelectorAll(":scope > .ce-block")).filter((b) => b.querySelector(".number-widget-box"));
		const anchor = numbers.length ? numbers[numbers.length - 1].nextSibling : redactor.firstChild;
		if (anchor !== el && el.nextSibling !== anchor) redactor.insertBefore(el, anchor);
		else if (el.parentNode !== redactor) redactor.insertBefore(el, anchor);
	}

	removeRecent(host) {
		const el = host.querySelector(":scope > .eui-mod-recent");
		if (el) el.remove();
	}

	async recent(host, { module, info, key }) {
		let el = host.querySelector(":scope > .eui-mod-recent");
		if (!module) {
			if (el) el.remove();
			return;
		}
		if (el && el.getAttribute("data-key") === key) {
			host.appendChild(el);
			return;
		}
		if (!el) {
			el = this.doc.createElement("section");
			el.className = "eui-mod-recent";
		}
		host.appendChild(el);
		el.setAttribute("data-key", key);
		el.innerHTML = `<header><h3>${svg("clock", "eui-ico is-sm")}${esc(__("Recent activity"))}</h3></header><div class="eui-mod-recent-body"><p class="eui-mod-empty">${esc(
			__("Loading…")
		)}</p></div>`;
		let rows = [];
		try {
			rows = await frappe.xcall(RECENT_API, { module, doctypes: JSON.stringify(info.doctypes) }, "GET");
		} catch (e) {
			rows = null;
		}
		if (el.getAttribute("data-key") !== key || !el.isConnected) return;
		const body = el.querySelector(".eui-mod-recent-body");
		if (rows === null) {
			body.innerHTML = `<p class="eui-mod-empty">${esc(__("Recent activity could not be loaded."))}</p>`;
			return;
		}
		if (!rows.length) {
			body.innerHTML = `<p class="eui-mod-empty">${esc(__("Nothing has changed in this module yet."))}</p>`;
			return;
		}
		body.innerHTML = `<ul>${rows
			.map((r) => {
				const status = r.status || (r.docstatus === 1 ? "Submitted" : r.docstatus === 2 ? "Cancelled" : "");
				const when = frappe.datetime && frappe.datetime.prettyDate ? frappe.datetime.prettyDate(r.modified, true) : "";
				return `<li><a href="${esc(frappe.utils.get_form_link(r.doctype, r.name))}">
					<span class="eui-mod-recent-dot" aria-hidden="true"></span>
					<span class="eui-mod-recent-main"><b>${esc(r.title || r.name)}</b><small>${esc(__(r.doctype))}${
						r.title && r.title !== r.name ? ` · ${esc(r.name)}` : ""
					} · ${esc(__("by {0}", [r.modified_by_name || r.modified_by]))}</small></span>
					${status ? `<span class="eui-mod-recent-status">${esc(__(status))}</span>` : ""}
					<small class="eui-mod-recent-when">${esc(when)}</small></a></li>`;
			})
			.join("")}</ul>`;
	}

	onClick(e) {
		const btn = e.target.closest && e.target.closest("[data-eui-mod-new]");
		if (btn) {
			e.preventDefault();
			frappe.new_doc(btn.getAttribute("data-eui-mod-new"));
		}
	}
}
