/* Interfaz de ReÚsalo Ibero: consume la API REST en /api/v1. */
const API = "/api/v1";

const state = {
  token: null,
  me: null,
  categories: [],
  myItems: [],
  postsCache: new Map(),
  filters: { q: "", type: "", category_id: "" },
  page: 0,
  pageSize: 10,
  publishType: "offer",
};

const LABELS = {
  type: { offer: "Se ofrece", wanted: "Se busca" },
  condition: { new: "Nuevo", good: "Buen estado", used: "Usado" },
  item: { available: "Disponible", committed: "Comprometido", exchanged: "Intercambiado" },
  post: { open: "Abierta", in_deal: "En acuerdo", completed: "Completada", closed: "Cerrada" },
  offer: {
    pending: "Pendiente", accepted: "En acuerdo", rejected: "Rechazada",
    withdrawn: "Retirada", completed: "Completada", cancelled: "Cancelada",
  },
  role: { student: "Estudiante", moderator: "Moderador", admin: "Administrador" },
};

// ---------- Íconos (trazos SVG) ----------

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  swap: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  headphones: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
  shirt: '<path d="M20.4 6.6 16 3a4 4 0 0 1-8 0L3.6 6.6a1 1 0 0 0-.2 1.3l1.7 2.6a1 1 0 0 0 1.3.3L8 10v11h8V10l1.6.8a1 1 0 0 0 1.3-.3l1.7-2.6a1 1 0 0 0-.2-1.3z"/>',
  sofa: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>',
  leaf: '<path d="M12 22V12"/><path d="M12 12C12 7 8 4 3 4c0 5 4 8 9 8z"/><path d="M12 15c0-4 3-7 8-7 0 4-3 7-8 7z"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  pin: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  recycle: '<path d="M21 12a9 9 0 0 1-15.5 6.3L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.3L21 8"/><path d="M21 3v5h-5"/>',
  nocoin: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  eyeoff: '<path d="M10.7 5.1A10 10 0 0 1 22 12a13 13 0 0 1-2.2 3M6.6 6.6A13.5 13.5 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ICONS.tag}</svg>`;
}

function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    if (!el.firstElementChild) el.innerHTML = icon(el.dataset.icon);
  });
}

// Ícono y color según el nombre de la categoría
function categoryLook(name = "") {
  const n = name.toLowerCase();
  if (n.includes("libro")) return { icon: "book", tint: "t-book" };
  if (n.includes("electr")) return { icon: "headphones", tint: "t-tech" };
  if (n.includes("labor")) return { icon: "flask", tint: "t-lab" };
  if (n.includes("ropa")) return { icon: "shirt", tint: "t-wear" };
  if (n.includes("mueble") || n.includes("hogar")) return { icon: "sofa", tint: "t-home" };
  if (n.includes("planta")) return { icon: "leaf", tint: "t-plant" };
  return { icon: "tag", tint: "t-other" };
}

// ---------- Utilidades ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function toast(message, isError = false) {
  const el = document.createElement("div");
  el.className = "toast" + (isError ? " error" : "");
  el.textContent = message;
  $("#toasts").appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function storage(action, key, value) {
  try {
    if (action === "get") return localStorage.getItem(key);
    if (action === "set") localStorage.setItem(key, value);
    if (action === "del") localStorage.removeItem(key);
  } catch { /* el navegador puede bloquear el almacenamiento */ }
  return null;
}

function errorMessage(body, status) {
  if (!body || !body.detail) return `Error ${status}`;
  if (typeof body.detail === "string") return body.detail;
  return body.detail.map((d) => d.msg.replace(/^Value error, /, "")).join(" · ");
}

async function api(path, { method = "GET", json, form } = {}) {
  const headers = {};
  let body;
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (json !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  if (form) body = new URLSearchParams(form);

  const res = await fetch(API + path, { method, headers, body });
  if (res.status === 401 && state.token) { logout(); throw new Error("Tu sesión expiró. Vuelve a entrar."); }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(errorMessage(data, res.status));
  return data;
}

async function run(fn, success) {
  try {
    const result = await fn();
    if (success) toast(success);
    return result;
  } catch (err) {
    toast(err.message, true);
    return undefined;
  }
}

const badge = (value, group) => `<span class="badge ${esc(value)}">${esc(LABELS[group]?.[value] ?? value)}</span>`;
const category = (id) => state.categories.find((c) => c.id === id);
const categoryName = (id) => category(id)?.name ?? "Sin categoría";
const isMod = () => ["moderator", "admin"].includes(state.me?.role);
const kg = (n) => `${Number(n).toLocaleString("es-MX", { maximumFractionDigits: 1 })} kg`;

function thumb(categoryId, cls = "row-thumb") {
  const look = categoryLook(categoryName(categoryId));
  return `<span class="${cls} ${look.tint}" data-icon="${look.icon}">${icon(look.icon)}</span>`;
}

// ---------- Sesión ----------

async function login(email, password) {
  const data = await api("/auth/login", { method: "POST", form: { username: email, password } });
  state.token = data.access_token;
  storage("set", "reusalo_token", state.token);
  await startApp();
}

function logout() {
  state.token = null;
  state.me = null;
  storage("del", "reusalo_token");
  $("#app-view").hidden = true;
  $("#auth-view").hidden = false;
}

async function startApp() {
  state.me = await api("/users/me");
  $("#user-name").textContent = state.me.full_name;
  $("#user-role").textContent = LABELS.role[state.me.role];
  $("#admin-tab").hidden = state.me.role !== "admin";
  $("#auth-view").hidden = true;
  $("#app-view").hidden = false;
  await loadCategories();
  await loadMyItems();
  showView("explore");
  refreshOffersCount();
}

// ---------- Navegación ----------

function showView(name, scrollTarget) {
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === name));
  $$("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== name; });
  const loaders = {
    explore: () => { loadPosts(); loadHeroImpact(); }, publish: loadMyItems, items: loadMyItems,
    offers: loadOffers, impact: loadImpact, admin: renderCategoriesAdmin,
  };
  loaders[name]?.();
  if (scrollTarget) {
    requestAnimationFrame(() => document.getElementById(scrollTarget)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  } else {
    window.scrollTo({ top: 0 });
  }
}

// ---------- Datos compartidos ----------

async function loadCategories() {
  state.categories = (await run(() => api("/categories"))) ?? [];
  $$("select[data-categories]").forEach((sel) => {
    sel.innerHTML = state.categories.length
      ? state.categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")
      : '<option value="">No hay categorías todavía</option>';
  });
  renderCategoryRow();
}

function renderCategoryRow() {
  const current = String(state.filters.category_id);
  const all = `<button class="cat ${current === "" ? "active" : ""}" data-cat="">
      <span class="cat-i t-other">${icon("grid")}</span>Todas</button>`;
  $("#cat-row").innerHTML = all + state.categories.map((c) => {
    const look = categoryLook(c.name);
    return `<button class="cat ${current === String(c.id) ? "active" : ""}" data-cat="${c.id}">
      <span class="cat-i ${look.tint}">${icon(look.icon)}</span>${esc(c.name)}</button>`;
  }).join("");
}

async function loadMyItems() {
  state.myItems = (await run(() => api("/items/mine"))) ?? [];
  const available = state.myItems.filter((i) => i.status === "available");
  $$("select[data-my-items]").forEach((sel) => {
    const optional = sel.hasAttribute("data-optional");
    const head = optional ? '<option value="">Abierto a propuestas</option>' : "";
    sel.innerHTML = head + available.map((i) => `<option value="${i.id}">${esc(i.title)}</option>`).join("");
    if (!available.length && !optional) sel.innerHTML = '<option value="">No tienes artículos disponibles</option>';
  });
  const count = $("#items-count");
  count.textContent = available.length;
  count.hidden = !available.length;
  renderMyItems();
}

async function getPost(id) {
  if (!state.postsCache.has(id)) {
    const post = await api(`/posts/${id}`).catch(() => null);
    state.postsCache.set(id, post);
  }
  return state.postsCache.get(id);
}

// ---------- Inicio ----------

async function loadHeroImpact() {
  const data = await api("/stats/impact").catch(() => null);
  if (data) $("#hero-kg").textContent = kg(data.kg_avoided);
}

async function loadPosts() {
  const params = new URLSearchParams({ limit: state.pageSize, offset: state.page * state.pageSize });
  for (const [k, v] of Object.entries(state.filters)) if (v) params.set(k, v);
  const data = await run(() => api(`/posts?${params}`));
  if (!data) return;
  data.results.forEach((p) => state.postsCache.set(p.id, p));

  const parts = [];
  if (state.filters.q) parts.push(`«${state.filters.q}»`);
  if (state.filters.category_id) parts.push(categoryName(Number(state.filters.category_id)));
  $("#results-count").textContent = `${data.total} ${data.total === 1 ? "publicación" : "publicaciones"}`
    + (parts.length ? ` · ${parts.join(" · ")}` : "");

  $("#posts-grid").innerHTML = data.results.length
    ? data.results.map(postCard).join("")
    : '<div class="empty">No hay publicaciones con esos filtros.</div>';

  const pages = Math.ceil(data.total / state.pageSize);
  $("#pager").innerHTML = pages > 1 ? `
    <button class="btn btn-ghost btn-sm" data-page="-1" ${state.page === 0 ? "disabled" : ""}>Anterior</button>
    <span class="muted small">Página ${state.page + 1} de ${pages}</span>
    <button class="btn btn-ghost btn-sm" data-page="1" ${state.page >= pages - 1 ? "disabled" : ""}>Siguiente</button>` : "";
}

function postCard(p) {
  const mine = p.author_id === state.me.id;
  const look = categoryLook(categoryName(p.category_id));
  const sub = [categoryName(p.category_id)];
  if (p.type === "offer" && p.item) sub.push(LABELS.condition[p.item.condition]);

  let extra = "";
  if (p.type === "wanted") {
    extra = `<div class="pextra">${p.item ? `Da a cambio: <b>${esc(p.item.title)}</b>` : "Abierto a propuestas"}</div>`;
  }

  const actions = [];
  if (isMod() && !mine) actions.push(`<button class="round warn" data-hide="${p.id}" title="Ocultar publicación">${icon("eyeoff")}</button>`);
  if (mine) actions.push(`<button class="round light" data-close="${p.id}" title="Cerrar publicación">${icon("x")}</button>`);
  else if (p.status === "open") {
    actions.push(`<button class="round" data-offer="${p.id}" title="${p.type === "wanted" ? "Lo tengo" : "Hacer una oferta"}">${icon("swap")}</button>`);
  }

  return `<article class="pcard">
    <div class="pimg ${look.tint}">
      <span class="pill ${p.type}">${LABELS.type[p.type]}</span>
      ${mine ? '<span class="pill pill-mine">Tuya</span>' : ""}
      <span data-icon="${look.icon}">${icon(look.icon)}</span>
    </div>
    <div class="pbody">
      <h3>${esc(p.title)}</h3>
      <div class="pmeta">${esc(sub.join(" · "))}</div>
      ${extra}
      <div class="pfoot">${badge(p.status, "post")}<div class="pactions">${actions.join("")}</div></div>
    </div>
  </article>`;
}

function applyFilters(changes) {
  Object.assign(state.filters, changes);
  state.page = 0;
  $$("#type-chips .fchip").forEach((c) => c.classList.toggle("active", c.dataset.type === state.filters.type));
  renderCategoryRow();
  showView("explore", "posts-section");
}

// ---------- Ofertar ----------

let offerPostId = null;

function openOfferDialog(postId) {
  const post = state.postsCache.get(postId);
  const available = state.myItems.filter((i) => i.status === "available");
  if (!available.length) {
    toast("Primero registra un artículo disponible en «Mis artículos».", true);
    return;
  }
  offerPostId = postId;
  $("#offer-target").textContent = `Para: ${post.title}`;
  $("#offer-items").innerHTML = available.map((i) => `
    <label><input type="checkbox" value="${i.id}"> ${esc(i.title)}
      <span class="badge">${esc(categoryName(i.category_id))}</span></label>`).join("");
  $("#offer-form").message.value = "";
  $("#offer-dialog").showModal();
}

async function sendOffer() {
  const ids = $$("#offer-items input:checked").map((c) => Number(c.value));
  if (ids.length < 1 || ids.length > 3) { toast("Selecciona de 1 a 3 artículos.", true); return; }
  const ok = await run(
    () => api(`/posts/${offerPostId}/offers`, {
      method: "POST", json: { item_ids: ids, message: $("#offer-form").message.value },
    }),
    "Oferta enviada",
  );
  if (ok) { $("#offer-dialog").close(); await loadMyItems(); }
}

// ---------- Publicar ----------

function setPublishType(type) {
  state.publishType = type;
  $$("#publish-type .seg").forEach((b) => b.classList.toggle("active", b.dataset.type === type));
  $$("#publish-form [data-only]").forEach((el) => { el.hidden = el.dataset.only !== type; });
}

async function publish(form) {
  const f = new FormData(form);
  const body = { type: state.publishType, title: f.get("title"), description: f.get("description") };
  if (state.publishType === "offer") {
    body.item_id = Number(f.get("item_id")) || null;
  } else {
    body.category_id = Number(f.get("category_id")) || null;
    if (f.get("wanted_item_id")) body.item_id = Number(f.get("wanted_item_id"));
  }
  const ok = await run(() => api("/posts", { method: "POST", json: body }), "Publicación creada");
  if (ok) { form.reset(); await loadMyItems(); applyFilters({ q: "", type: "", category_id: "" }); }
}

// ---------- Mis artículos ----------

function renderMyItems() {
  $("#items-list").innerHTML = state.myItems.length ? state.myItems.map((i) => `
    <div class="row"><div class="row-top">
      <div class="row-title">${thumb(i.category_id)}<div><h3>${esc(i.title)}</h3>
        <div class="pmeta">${esc(categoryName(i.category_id))} · ${esc(LABELS.condition[i.condition])}</div></div></div>
      <div class="actions">${badge(i.status, "item")}
        ${i.status === "available" ? `<button class="btn btn-ghost btn-sm" data-delete-item="${i.id}">Eliminar</button>` : ""}</div>
    </div>${i.description ? `<p class="muted small">${esc(i.description)}</p>` : ""}</div>`).join("")
    : '<div class="empty">Aún no registras artículos.</div>';
}

// ---------- Ofertas ----------

async function loadOffers() {
  const [received, sent] = await Promise.all([
    run(() => api("/offers/received")), run(() => api("/offers/sent")),
  ]);
  await Promise.all([...(received ?? []), ...(sent ?? [])].map((o) => getPost(o.post_id)));
  $("#received-list").innerHTML = renderOffers(received ?? [], "received");
  $("#sent-list").innerHTML = renderOffers(sent ?? [], "sent");
  refreshOffersCount(received);
}

function renderOffers(offers, side) {
  if (!offers.length) return `<div class="empty">${side === "received" ? "Nadie te ha ofertado todavía." : "No has enviado ofertas."}</div>`;
  return offers.map((o) => {
    const post = state.postsCache.get(o.post_id);
    const items = o.items.map((i) => `<span class="chip">${esc(i.title)}</span>`).join("");
    const iConfirmed = side === "received" ? o.confirmed_by_author : o.confirmed_by_bidder;
    const otherConfirmed = side === "received" ? o.confirmed_by_bidder : o.confirmed_by_author;
    let actions = "";
    if (o.status === "pending" && side === "received") {
      actions = `<button class="btn btn-dark btn-sm" data-act="accept" data-id="${o.id}">Aceptar</button>
        <button class="btn btn-ghost btn-sm" data-act="reject" data-id="${o.id}">Rechazar</button>`;
    } else if (o.status === "pending") {
      actions = `<button class="btn btn-ghost btn-sm" data-act="withdraw" data-id="${o.id}">Retirar</button>`;
    } else if (o.status === "accepted") {
      actions = `${iConfirmed ? '<span class="muted small">Ya confirmaste la entrega</span>'
        : `<button class="btn btn-dark btn-sm" data-act="confirm" data-id="${o.id}">Confirmar entrega</button>`}
        <button class="btn btn-ghost btn-sm" data-contact="${o.id}">Ver contacto</button>
        <button class="btn btn-danger btn-sm" data-act="cancel" data-id="${o.id}">Cancelar acuerdo</button>`;
    }
    const waiting = o.status === "accepted" && iConfirmed && !otherConfirmed
      ? '<p class="muted small">Esperando la confirmación de la otra parte.</p>' : "";
    return `<div class="row">
      <div class="row-top"><div class="row-title">${post ? thumb(post.category_id) : ""}<div>
        <h3>${esc(post?.title ?? "Publicación #" + o.post_id)}</h3>
        <div class="pmeta">${side === "received" ? "Te ofrecen:" : "Ofreciste:"}</div></div></div>
        ${badge(o.status, "offer")}</div>
      <div class="chips">${items}</div>
      ${o.message ? `<p class="muted small">“${esc(o.message)}”</p>` : ""}
      ${waiting}
      <div class="contact" id="contact-${o.id}" hidden></div>
      ${actions ? `<div class="actions">${actions}</div>` : ""}
    </div>`;
  }).join("");
}

async function offerAction(action, id) {
  const messages = {
    accept: "Oferta aceptada: coordinen la entrega", reject: "Oferta rechazada",
    withdraw: "Oferta retirada", confirm: "Entrega confirmada", cancel: "Acuerdo cancelado",
  };
  if (action === "cancel" && !confirm("¿Cancelar este acuerdo? La publicación volverá a abrirse.")) return;
  const ok = await run(() => api(`/offers/${id}/${action}`, { method: "POST" }), messages[action]);
  if (ok) { state.postsCache.clear(); await loadMyItems(); await loadOffers(); }
}

async function showContact(id) {
  const data = await run(() => api(`/offers/${id}/contact`));
  if (!data) return;
  const box = $(`#contact-${id}`);
  box.hidden = false;
  box.innerHTML = `Autor: <b>${esc(data.author_email)}</b> · Ofertante: <b>${esc(data.bidder_email)}</b>`;
}

async function refreshOffersCount(received) {
  const list = received ?? (await api("/offers/received").catch(() => []));
  const pending = list.filter((o) => o.status === "pending").length;
  const count = $("#offers-count");
  count.textContent = pending;
  count.hidden = !pending;
  count.classList.toggle("alert", pending > 0);
}

// ---------- Impacto ----------

async function loadImpact() {
  const data = await run(() => api("/stats/impact"));
  if (!data) return;
  $("#stats").innerHTML = [
    [data.exchanges_completed, "intercambios completados"],
    [data.items_exchanged, "artículos reutilizados"],
    [kg(data.kg_avoided), "de residuos evitados (estimado)"],
  ].map(([n, l]) => `<div class="stat"><div class="num">${esc(n)}</div><div class="lbl">${l}</div></div>`).join("");

  const max = Math.max(...data.by_category.map((c) => Number(c.kg_avoided)), 0);
  $("#impact-categories").innerHTML = `<h2 class="display">Por categoría</h2>` + (data.by_category.length
    ? data.by_category.map((c) => `<div class="bar-row"><span>${esc(c.category)}</span>
        <div class="bar"><span style="width:${max ? (Number(c.kg_avoided) / max) * 100 : 0}%"></span></div>
        <span class="val">${esc(c.kg_avoided)} kg</span></div>`).join("")
    : '<p class="muted" style="margin-top:.75rem">Todavía no hay intercambios completados.</p>');
}

// ---------- Administración ----------

function renderCategoriesAdmin() {
  $("#categories-list").innerHTML = state.categories.length ? state.categories.map((c) => `
    <div class="row"><div class="row-top"><div class="row-title">${thumb(c.id)}<h3>${esc(c.name)}</h3></div>
    <span class="chip">${esc(c.avg_weight_kg)} kg promedio</span></div></div>`).join("")
    : '<div class="empty">No hay categorías.</div>';
}

// ---------- Eventos ----------

function bindEvents() {
  $$("[data-auth-tab]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-auth-tab]").forEach((x) => x.classList.toggle("active", x === b));
    $("#login-form").hidden = b.dataset.authTab !== "login";
    $("#register-form").hidden = b.dataset.authTab !== "register";
  }));

  $("#login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    run(() => login(f.get("email"), f.get("password")));
  });

  $("#register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const ok = await run(() => api("/auth/register", { method: "POST", json: f }), "Cuenta creada");
    if (ok) await run(() => login(f.email, f.password));
  });

  $("#logout").addEventListener("click", logout);
  $("#tabs").addEventListener("click", (e) => { const t = e.target.closest(".tab"); if (t) showView(t.dataset.view); });

  // Navegación global: data-goto, data-scroll y banners promocionales
  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-goto]");
    const scroll = e.target.closest("[data-scroll]");
    const promo = e.target.closest("[data-promo]");
    if (go) {
      e.preventDefault();
      showView(go.dataset.goto, go.dataset.scroll);
    } else if (scroll) {
      document.getElementById(scroll.dataset.scroll)?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (promo) {
      e.preventDefault();
      if (promo.dataset.promo === "impact") showView("impact");
      else applyFilters({ type: promo.dataset.promo });
    }
  });

  $("#search").addEventListener("submit", (e) => {
    e.preventDefault();
    applyFilters({ q: e.target.q.value.trim() });
  });
  $("#cat-row").addEventListener("click", (e) => {
    const c = e.target.closest("[data-cat]");
    if (c) applyFilters({ category_id: c.dataset.cat });
  });
  $("#type-chips").addEventListener("click", (e) => {
    const c = e.target.closest("[data-type]");
    if (c) applyFilters({ type: c.dataset.type });
  });
  $("#pager").addEventListener("click", (e) => {
    const b = e.target.closest("[data-page]");
    if (b) { state.page += Number(b.dataset.page); loadPosts(); }
  });

  $("#posts-grid").addEventListener("click", async (e) => {
    const offer = e.target.closest("[data-offer]");
    const close = e.target.closest("[data-close]");
    const hide = e.target.closest("[data-hide]");
    if (offer) { await loadMyItems(); openOfferDialog(Number(offer.dataset.offer)); }
    if (close && confirm("¿Cerrar esta publicación? Las ofertas pendientes se rechazarán.")) {
      if (await run(() => api(`/posts/${close.dataset.close}/close`, { method: "POST" }), "Publicación cerrada")) {
        await loadMyItems(); loadPosts();
      }
    }
    if (hide && confirm("¿Ocultar esta publicación?")) {
      if (await run(() => api(`/posts/${hide.dataset.hide}/hide`, { method: "PATCH" }), "Publicación ocultada")) loadPosts();
    }
  });

  $("#offer-form").addEventListener("submit", (e) => {
    if (e.submitter?.value === "send") { e.preventDefault(); sendOffer(); }
  });

  $$("#publish-type .seg").forEach((b) => b.addEventListener("click", () => setPublishType(b.dataset.type)));
  $("#publish-form").addEventListener("submit", (e) => { e.preventDefault(); publish(e.target); });

  $("#item-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    f.category_id = Number(f.category_id);
    if (await run(() => api("/items", { method: "POST", json: f }), "Artículo registrado")) {
      e.target.reset();
      loadMyItems();
    }
  });

  $("#items-list").addEventListener("click", async (e) => {
    const del = e.target.closest("[data-delete-item]");
    if (del && confirm("¿Eliminar este artículo?")) {
      if (await run(() => api(`/items/${del.dataset.deleteItem}`, { method: "DELETE" }), "Artículo eliminado")) loadMyItems();
    }
  });

  $("[data-panel='offers']").addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]");
    const contact = e.target.closest("[data-contact]");
    if (act) offerAction(act.dataset.act, act.dataset.id);
    if (contact) showContact(contact.dataset.contact);
  });

  $("#category-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (await run(() => api("/categories", { method: "POST", json: f }), "Categoría creada")) {
      e.target.reset();
      await loadCategories();
      renderCategoriesAdmin();
    }
  });
}

// ---------- Inicio ----------

hydrateIcons();
bindEvents();
setPublishType("offer");
state.token = storage("get", "reusalo_token");
if (state.token) {
  startApp().catch(() => logout());
} else {
  logout();
}
