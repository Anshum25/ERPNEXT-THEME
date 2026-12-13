// Profile button for the experience home: the user's avatar in the page
// header opens a menu with the account actions Frappe 16 keeps elsewhere
// (My Settings, theme, About, Log out...), plus the site's own Navbar
// Settings items. Every action calls Frappe's own function, and an action
// this Frappe version lacks is left out.

const STYLE_ID = "eui-profile-menu-style";
const CSS = `
.eui-profile { position: relative; margin-left: 8px; }
.eui-profile-btn { display: inline-flex; align-items: center; gap: 8px; padding: 2px 10px 2px 3px;
  border: 1px solid var(--border-color, #e2e8f0); border-radius: 999px; background: var(--card-bg, #fff);
  cursor: pointer; height: 32px; color: var(--text-color, #1f2937); }
.eui-profile-btn:hover { background: var(--subtle-fg, #f3f4f6); }
.eui-profile-btn .avatar { width: 26px; height: 26px; }
.eui-profile-name { font-size: 13px; font-weight: 500; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.eui-profile .dropdown-menu { min-width: 230px; padding: 6px; border-radius: 10px; }
.eui-profile-head { padding: 8px 10px 10px; border-bottom: 1px solid var(--border-color, #e2e8f0); margin-bottom: 4px; }
.eui-profile-head b { display: block; font-size: 13px; }
.eui-profile-head small { color: var(--text-muted, #6b7280); word-break: break-all; }
.eui-profile .dropdown-menu .dropdown-item { display: flex !important; flex-direction: row !important; align-items: center !important;
  justify-content: flex-start !important; text-align: left !important; gap: 10px; border-radius: 6px; padding: 7px 10px; font-size: 13px; width: 100%; }
.eui-profile .dropdown-item .eui-pi { flex: 0 0 18px; width: 18px; display: inline-flex; justify-content: center; }
.eui-profile .dropdown-item .eui-pi svg { width: 16px; height: 16px; }
.eui-profile .dropdown-item .eui-pl { flex: 1 1 auto; text-align: left; }
.eui-profile-head { text-align: left; }
.eui-profile .dropdown-item.is-danger { color: var(--red-600, #dc2626); }
@media (max-width: 767px) { .eui-profile-name { display: none; } .eui-profile-btn { padding-right: 3px; } }
`;

const has = (fn) => typeof fn === "function";
const toolbar = () => (frappe.ui && frappe.ui.toolbar) || {};

function items() {
	const t = toolbar();
	const list = [
		{ label: __("My Settings"), icon: "user", run: () => (has(t.route_to_user) ? t.route_to_user() : frappe.set_route("Form", "User", frappe.session.user)) },
		{ label: __("Appearance & Theme"), icon: "palette", run: () => frappe.set_route("ui-preferences") },
		has(t.setup_session_defaults) && { label: __("Session Defaults"), icon: "sliders-horizontal", run: () => t.setup_session_defaults() },
		has(frappe.ui.ThemeSwitcher) && { label: __("Toggle Theme"), icon: "moon", run: () => new frappe.ui.ThemeSwitcher().show() },
		has(t.toggle_full_width) && { label: __("Toggle Full Width"), icon: "maximize", run: () => t.toggle_full_width() },
		has(t.clear_cache) && { label: __("Reload"), icon: "rotate-ccw", run: () => t.clear_cache() },
	];
	// The site's own entries (Navbar Settings > Settings Dropdown), as Frappe adds them.
	// Skip entries already in the list above (the theme adds "Appearance & Theme" there too).
	const own = new Set(list.filter(Boolean).map((it) => it.label.toLowerCase()));
	const custom = ((frappe.boot.navbar_settings || {}).settings_dropdown || []).filter(
		(d) => d && !d.hidden && d.item_label && !own.has(__(d.item_label).toLowerCase()) && d.route !== "/desk/ui-preferences"
	);
	const extra = custom.map((d) => ({
		label: __(d.item_label),
		icon: d.icon || "list",
		run: () => (d.item_type === "Route" && d.route ? frappe.set_route(d.route) : d.action && frappe.utils.eval(d.action)),
	}));
	const tail = [
		has(t.show_about) && { label: __("About"), icon: "info", run: () => t.show_about() },
		{ label: __("Log out"), icon: "logout", danger: true, run: () => frappe.app.logout() },
	];
	return [...list.filter(Boolean), ...(extra.length ? ["-", ...extra] : []), "-", ...tail.filter(Boolean)];
}

function iconHtml(name) {
	try {
		return frappe.utils.icon(name, "sm");
	} catch (e) {
		return "";
	}
}

export function addProfileMenu(page) {
	if (!page || !page.page_actions || frappe.session.user === "Guest") return;
	const $actions = $(page.page_actions);
	if ($actions.find(".eui-profile").length) return;
	if (!document.getElementById(STYLE_ID)) {
		const s = document.createElement("style");
		s.id = STYLE_ID;
		s.textContent = CSS;
		document.head.appendChild(s);
	}
	const user = frappe.session.user;
	const info = (frappe.user_info && frappe.user_info(user)) || {};
	const name = info.fullname || frappe.session.user_fullname || user;
	const email = (frappe.boot.user && frappe.boot.user.email) || info.email || user;
	const esc = frappe.utils.escape_html;
	const list = items();
	const $wrap = $(`
		<div class="eui-profile dropdown">
			<button type="button" class="eui-profile-btn" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" title="${esc(name)}">
				${frappe.avatar(user, "avatar-small")}
				<span class="eui-profile-name">${esc(name)}</span>
			</button>
			<div class="dropdown-menu dropdown-menu-right" role="menu">
				<div class="eui-profile-head"><b>${esc(name)}</b><small>${esc(email)}</small></div>
				${list
					.map((it, i) =>
						it === "-"
							? '<div class="dropdown-divider"></div>'
							: `<a href="#" class="dropdown-item${it.danger ? " is-danger" : ""}" data-idx="${i}" role="menuitem"><span class="eui-pi">${iconHtml(it.icon)}</span><span class="eui-pl">${esc(it.label)}</span></a>`
					)
					.join("")}
			</div>
		</div>`);
	$wrap.on("click", ".dropdown-item", (e) => {
		e.preventDefault();
		const it = list[Number(e.currentTarget.dataset.idx)];
		try {
			it && it.run();
		} catch (err) {
			console.error("erpnext_ui: profile menu action failed", err);
		}
	});
	$actions.append($wrap);
}
