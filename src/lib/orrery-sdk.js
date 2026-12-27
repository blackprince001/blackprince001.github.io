// The Orrery browser SDK, built from packages/sdk. Don't edit it here.
// agent-analytics-docs/packages/sdk/src/page.ts
var ARRIVAL_KEY = "orrery.arrival";
var VISIT_GAP_MS = 18e5;
var MAX_PATH = 512;
var HOST = /^(?=.{1,253}$)[a-z0-9._-]*[a-z][a-z0-9_-]*\.?$/;
var UTM = /^[A-Za-z0-9 _.~+-]{1,100}$/;
var LANGUAGE = /^[A-Za-z0-9-]{1,35}$/;
var TIME_ZONE = /^[A-Za-z0-9_+/-]{1,64}$/;
var UTM_KEYS = [
	["utmSource", "utm_source"],
	["utmMedium", "utm_medium"],
	["utmCampaign", "utm_campaign"]
];
var fitting = (value, pattern) => typeof value === "string" && pattern.test(value) ? value : void 0;
/** Reading a browser global can throw in sandboxed frames. */
function attempt(read) {
	try {
		return read();
	} catch {
		return;
	}
}
function referrerHost() {
	const referrer = attempt(() => new URL(document.referrer));
	if (!referrer || !/^(https?|android-app):$/.test(referrer.protocol)) return;
	const host = referrer.hostname.toLowerCase();
	if (host === location.hostname.toLowerCase()) return;
	return fitting(host, HOST);
}
/** Drops empty fields so they never reach the wire. */
function present(details) {
	return Object.fromEntries(Object.entries(details).filter(([, value]) => value !== void 0));
}
/** Where the visit came from, taken when the page loads. Later pages of the
*  same visit keep what the first one found. */
function arrival(session, now, lastEventAt) {
	const kept = attempt(() => JSON.parse(session.getItem(ARRIVAL_KEY) ?? ""));
	if (kept && now - Math.max(Number(kept.at), lastEventAt) < VISIT_GAP_MS) return present({
		referrerHost: fitting(kept.referrerHost, HOST),
		utmSource: fitting(kept.utmSource, UTM),
		utmMedium: fitting(kept.utmMedium, UTM),
		utmCampaign: fitting(kept.utmCampaign, UTM)
	});
	const query = attempt(() => new URLSearchParams(location.search));
	const found = { referrerHost: referrerHost() };
	for (const [field, name] of UTM_KEYS) found[field] = fitting(query?.get(name)?.trim(), UTM);
	session.setItem(ARRIVAL_KEY, JSON.stringify({
		...found,
		at: now
	}));
	return present(found);
}
/** A path as it may be sent, or nothing. */
function sentPath(pathname, rewrite) {
	return attempt(() => {
		const raw = rewrite ? rewrite(pathname) : pathname;
		if (!raw) return;
		const path = raw.split(/[?#]/, 1)[0].replace(/[^\x21-\x7e]+/g, (part) => encodeURI(part));
		return path.startsWith("/") && path.length <= MAX_PATH && !/@|%40/.test(path) ? path : void 0;
	});
}
var BROWSERS = [
	["Other", /ucbrowser|yabrowser|miuibrowser|silk\/|puffin/i],
	["Edge", /edg(e|a|ios)?\//i],
	["Opera", /opr\/|opios|opt\/|opera/i],
	["Samsung Internet", /samsungbrowser/i],
	["Firefox", /firefox|fxios/i],
	["Chrome", /chrome|crios|chromium/i],
	["Safari", /version\/[\d.]+.*safari/i]
];
var SYSTEMS = [
	["Android", /android/i],
	["iOS", /iphone|ipad|ipod/i],
	["ChromeOS", /cros /i],
	["Windows", /windows/i],
	["macOS", /mac os x|macintosh/i],
	["Linux", /linux/i]
];
var named = (names, agent) => names.find(([, pattern]) => pattern.test(agent))?.[0] ?? "Other";
function client() {
	const agent = attempt(() => navigator.userAgent);
	if (!agent) return {};
	let system = named(SYSTEMS, agent);
	const iPad = /ipad/i.test(agent) || system === "macOS" && (navigator.maxTouchPoints ?? 0) > 1;
	if (iPad) system = "iOS";
	const tablet = iPad || /tablet/i.test(agent) || /android/i.test(agent) && !/mobi/i.test(agent);
	const phone = /mobi|iphone|ipod/i.test(agent);
	return {
		device: tablet ? "tablet" : phone ? "phone" : "computer",
		browser: named(BROWSERS, agent),
		system
	};
}
/** Returns what to attach to the next event, or nothing outside a browser. */
function pageReader(session, now, lastEventAt, rewrite) {
	if (typeof location === "undefined") return () => void 0;
	const fixed = {
		...arrival(session, now, lastEventAt),
		...client(),
		language: fitting(attempt(() => navigator.language), LANGUAGE),
		timeZone: fitting(attempt(() => Intl.DateTimeFormat().resolvedOptions().timeZone), TIME_ZONE)
	};
	return () => present({
		path: sentPath(location.pathname, rewrite),
		...fixed
	});
}
// agent-analytics-docs/packages/sdk/src/clicks.ts
var MAX_NAME = 120;
var PRESSED = "a[href], area[href], button, summary, [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox], [role=radio], input[type=button], input[type=submit], input[type=reset], input[type=image], [data-orrery]";
var FIELDS = "input, select, textarea";
var AREAS = "nav, dialog, section, aside, form, fieldset, [role=dialog], [role=group], [role=navigation], [role=search], [role=region]";
var SILENT = /* @__PURE__ */ new Set([
	"SCRIPT",
	"STYLE",
	"INPUT",
	"SELECT",
	"TEXTAREA"
]);
var PRIVATE = /@|\d(?:[\s().-]*\d){6,}/;
function textOf(node) {
	if (node.nodeType === 3) return node.nodeValue ?? "";
	if (node.nodeType !== 1) return "";
	const element = node;
	if (SILENT.has(element.tagName)) return "";
	if (element.getAttribute("aria-hidden") === "true") return "";
	if (element.tagName === "IMG") return element.getAttribute("alt") ?? "";
	return [...element.childNodes].map(textOf).join(" ");
}
/** One line, without a count at its end that would rename it every week. */
function tidy(text) {
	const line = (text ?? "").replace(/\s+/g, " ").trim().replace(/ \(\d+\)$/, "");
	const letters = [...line];
	return letters.length > MAX_NAME ? `${letters.slice(0, 119).join("").trimEnd()}…` : line;
}
function labelOf(element) {
	return tidy((element.getAttribute("aria-labelledby") ?? "").split(/\s+/).map((id) => id && element.ownerDocument.getElementById(id)).map((found) => found ? textOf(found) : "").join(" ")) || tidy(element.getAttribute("aria-label"));
}
function nameOf(element, field) {
	const given = tidy(element.getAttribute("data-orrery"));
	if (given) return given;
	const label = field ? element.labels?.[0] : void 0;
	const found = labelOf(element) || label && tidy(textOf(label)) || !field && tidy(textOf(element)) || tidy(element.getAttribute("title")) || tidy(element.getAttribute("placeholder")) || /^(submit|button|reset)$/.test(element.getAttribute("type") ?? "") && tidy(element.getAttribute("value"));
	if (found && !PRIVATE.test(found)) return found;
	return field ? "Field" : element.matches("a, area") ? "Link" : "Button";
}
function areaOf(element) {
	const given = element.closest("[data-orrery-area]");
	if (given) return tidy(given.getAttribute("data-orrery-area")) || void 0;
	let area = element.parentElement?.closest(AREAS);
	while (area) {
		const label = labelOf(area);
		if (label) return PRIVATE.test(label) ? void 0 : label;
		area = area.parentElement?.closest(AREAS);
	}
}
function leadsTo(element, rewrite) {
	const { href } = element;
	if (typeof href !== "string" || !URL.canParse(href)) return void 0;
	const url = new URL(href);
	if (url.protocol === "mailto:") return "email";
	if (url.protocol === "tel:") return "phone";
	if (!/^https?:$/.test(url.protocol)) return void 0;
	return url.host === location.host ? sentPath(url.pathname, rewrite) : url.host;
}
/** What a click or a changed field should be recorded as, if anything. */
function describe(target, type, rewrite) {
	if (!(target instanceof Element)) return void 0;
	const field = type === "change";
	const element = target.closest(field ? FIELDS : PRESSED);
	if (!element || element.closest("[data-orrery-ignore]")) return void 0;
	const click = { name: nameOf(element, field) };
	const area = areaOf(element);
	if (area) click.area = area;
	const to = leadsTo(element, rewrite);
	if (to) click.to = to;
	return click;
}
/** Reports every click until the returned function is called. */
function watchClicks(report, rewrite) {
	const listen = (event) => {
		if (!event.isTrusted) return;
		if (event.type === "auxclick" && event.button !== 1) return;
		try {
			const type = event.type === "change" ? "change" : "click";
			const click = describe(event.composedPath()[0], type, rewrite);
			if (click) report(click);
		} catch {}
	};
	const types = [
		"click",
		"auxclick",
		"change"
	];
	for (const type of types) document.addEventListener(type, listen, true);
	return () => {
		for (const type of types) document.removeEventListener(type, listen, true);
	};
}
// agent-analytics-docs/packages/sdk/src/index.ts
var DEFAULT_FLUSH_MS = 5e3;
var DEFAULT_MAX_BYTES = 1048576;
var BACKOFF_STEPS_MS = [
	1e3,
	2e3,
	4e3,
	8e3,
	16e3
];
var MAX_RETRY_AFTER_S = 60;
var MAX_BATCH_EVENTS = 100;
var MAX_BODY_BYTES = 307200;
var MAX_KEEPALIVE_BYTES = 61440;
var MAX_CLOCK_LEAD_MS = 6e4;
var EVENT_NAME_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;
var encoder = new TextEncoder();
var utf8Bytes = (text) => encoder.encode(text).length;
function createOrrery(config) {
	const clock = config.clock ?? (() => /* @__PURE__ */ new Date());
	const fetcher = config.fetcher ?? ((...args) => fetch(...args));
	const randomUUID = config.randomUUID ?? (() => crypto.randomUUID());
	const maxQueueBytes = config.maxQueueBytes ?? DEFAULT_MAX_BYTES;
	const flushIntervalMs = config.flushIntervalMs ?? DEFAULT_FLUSH_MS;
	const onDiagnostic = config.onDiagnostic ?? (() => {});
	const emit = (kind, eventId, detail) => {
		try {
			onDiagnostic({
				kind,
				eventId,
				detail,
				at: clock().getTime()
			});
		} catch {}
	};
	const memory = /* @__PURE__ */ new Map();
	const wrap = (backing) => ({
		getItem: (key) => {
			try {
				return backing?.getItem(key) ?? memory.get(key) ?? null;
			} catch {
				return memory.get(key) ?? null;
			}
		},
		setItem: (key, value) => {
			memory.set(key, value);
			try {
				backing?.setItem(key, value);
			} catch {}
		},
		removeItem: (key) => {
			memory.delete(key);
			try {
				backing?.removeItem(key);
			} catch {}
		}
	});
	const local = wrap(config.storage);
	const sessionStore = wrap(config.session);
	const instanceId = local.getItem("orrery.instanceId") ?? randomUUID();
	local.setItem("orrery.instanceId", instanceId);
	const tabId = sessionStore.getItem("orrery.tabId") ?? randomUUID();
	sessionStore.setItem("orrery.tabId", tabId);
	let anonymousId = local.getItem("orrery.anonymousId") ?? randomUUID();
	local.setItem("orrery.anonymousId", anonymousId);
	let activeIdentified = local.getItem("orrery.activeIdentified");
	let lastOccurredAt = Number(sessionStore.getItem("orrery.lastOccurredAt")) || 0;
	const nextOccurredAt = () => {
		const now = clock().getTime();
		lastOccurredAt = now <= lastOccurredAt && lastOccurredAt - now < MAX_CLOCK_LEAD_MS ? lastOccurredAt + 1 : now;
		sessionStore.setItem("orrery.lastOccurredAt", String(lastOccurredAt));
		return new Date(lastOccurredAt).toISOString();
	};
	const readPage = config.pageDetails === false ? null : pageReader(sessionStore, clock().getTime(), lastOccurredAt, config.pagePath);
	let queue = [];
	let queueBytes = 0;
	let timer = null;
	let retryTimer = null;
	let backoffLevel = 0;
	let draining = null;
	const inFlight = /* @__PURE__ */ new Set();
	let keepaliveBytes = 0;
	const bodyHead = `{"environment":${JSON.stringify(config.environment)},"events":[`;
	const bodyTail = "]}";
	const envelopeBytes = utf8Bytes(bodyHead + bodyTail);
	const counters = {
		dropped: 0,
		rejected: 0,
		conflicts: 0,
		sent: 0,
		retries: 0
	};
	let lastError;
	let stopClicks = () => {};
	const destroy = () => {
		stopClicks();
		if (timer) clearTimeout(timer);
		if (retryTimer) clearTimeout(retryTimer);
		timer = null;
		retryTimer = null;
		if (typeof window !== "undefined") {
			window.removeEventListener("pagehide", leave);
			document.removeEventListener("visibilitychange", leaveIfHidden);
		}
	};
	const currentActor = () => activeIdentified ? {
		kind: "identified",
		id: activeIdentified
	} : {
		kind: "anonymous",
		id: anonymousId
	};
	const enqueue = (eventName, item) => {
		if (!EVENT_NAME_PATTERN.test(eventName)) {
			emit("refused", void 0, `Event name ${eventName} does not match the contract pattern.`);
			return { error: "Event names start with a lowercase letter and use lowercase letters, digits, or underscores." };
		}
		let payload;
		try {
			payload = JSON.stringify(item);
		} catch {
			const detail = "Event properties and context must be JSON values.";
			emit("refused", void 0, detail);
			return { error: detail };
		}
		const bytes = utf8Bytes(payload);
		while (queueBytes + bytes > maxQueueBytes && queue.length > 0) {
			const droppedEvent = queue.shift();
			if (!droppedEvent) break;
			queueBytes -= droppedEvent.bytes;
			counters.dropped += 1;
			emit("dropped", droppedEvent.eventId, "Queue exceeded its byte budget.");
		}
		if (queueBytes + bytes > maxQueueBytes) {
			emit("refused", void 0, "Single event exceeds the whole queue budget.");
			return { error: "Event exceeds the queue budget; it was not queued." };
		}
		const eventId = String(item.event.eventId);
		queue.push({
			eventId,
			payload,
			bytes
		});
		queueBytes += bytes;
		emit("enqueued", eventId);
		schedule();
		return { eventId };
	};
	const submitEvent = (eventName, actor, transition, options = {}) => {
		const occurredAt = nextOccurredAt();
		const item = { event: {
			schemaVersion: 1,
			eventId: randomUUID(),
			eventName,
			occurredAt,
			projectId: config.projectId,
			environment: config.environment,
			source: {
				kind: "browser",
				id: config.sourceId,
				sdkName: "orrery-web",
				sdkVersion: "0.1.0"
			},
			actor,
			sessionId: options.sessionId ?? null,
			traceId: options.traceId ?? null,
			properties: options.properties ?? {},
			context: options.context ?? {}
		} };
		item.clientContext = {
			instanceId,
			tabId
		};
		const page = readPage?.();
		if (page) item.pageDetails = page;
		if (transition) item.identityTransition = transition;
		return enqueue(eventName, item);
	};
	const capture = (eventName, options = {}) => submitEvent(eventName, currentActor(), null, options);
	const identify = (identifiedId) => {
		if (activeIdentified && activeIdentified !== identifiedId) {
			emit("refused", void 0, "Account switch requires logout.");
			return { error: "A different identify without logout is rejected." };
		}
		const result = submitEvent("identity_identified", {
			kind: "identified",
			id: identifiedId
		}, {
			kind: "identify",
			anonymousId,
			identifiedId
		});
		if (!result.error) {
			activeIdentified = identifiedId;
			local.setItem("orrery.activeIdentified", identifiedId);
		}
		return result;
	};
	const logout = () => {
		if (!activeIdentified) {
			emit("refused", void 0, "Logout without an identified actor.");
			return { error: "Logout requires an identified actor." };
		}
		const identifiedId = activeIdentified;
		const nextAnonymousId = randomUUID();
		const result = submitEvent("identity_logged_out", {
			kind: "identified",
			id: identifiedId
		}, {
			kind: "logout",
			identifiedId,
			nextAnonymousId
		});
		if (!result.error) {
			activeIdentified = null;
			anonymousId = nextAnonymousId;
			local.removeItem("orrery.activeIdentified");
			local.setItem("orrery.anonymousId", anonymousId);
		}
		return result;
	};
	const revokeIdentify = (identifyEventId) => submitEvent("identity_reversed", currentActor(), {
		kind: "revoke_identify",
		identifyEventId
	});
	const schedule = () => {
		if (queue.length === 0 || timer || retryTimer) return;
		timer = setTimeout(() => {
			timer = null;
			flush();
		}, flushIntervalMs);
	};
	const pending = () => queue.filter((entry) => !inFlight.has(entry));
	/** The longest prefix that fits, and never less than one event. */
	const takeBatch = (entries, maxEvents, maxBytes) => {
		const batch = [];
		let bytes = envelopeBytes;
		for (const entry of entries) {
			const next = bytes + entry.bytes + (batch.length > 0 ? 1 : 0);
			if (batch.length > 0 && (batch.length >= maxEvents || next > maxBytes)) break;
			batch.push(entry);
			bytes = next;
		}
		return {
			batch,
			bytes
		};
	};
	const remove = (entries) => {
		const before = queue.length;
		queue = queue.filter((entry) => {
			if (!entries.has(entry)) return true;
			queueBytes -= entry.bytes;
			return false;
		});
		return before - queue.length;
	};
	/** Applies the per-event verdicts and returns the events that got one. */
	const settle = async (batch, response) => {
		const body = await response.json();
		const unsettled = new Map(batch.map((entry) => [entry.eventId, entry]));
		const settled = /* @__PURE__ */ new Set();
		for (const result of body.results ?? []) {
			const entry = result.eventId && unsettled.get(result.eventId);
			if (!entry) continue;
			unsettled.delete(entry.eventId);
			settled.add(entry);
			let kind = "rejected";
			if (result.status === "accepted") {
				counters.sent += 1;
				kind = "accepted";
			} else if (result.status === "duplicate") kind = "duplicate";
			else if (result.status === "conflict") {
				counters.conflicts += 1;
				kind = "conflict";
			} else counters.rejected += 1;
			emit(kind, entry.eventId);
		}
		remove(settled);
		return settled;
	};
	const send = async (batch, keepalive) => {
		for (const entry of batch) inFlight.add(entry);
		try {
			const response = await fetcher(`${config.endpoint}/api/ingest/events`, {
				method: "POST",
				keepalive,
				headers: {
					authorization: `Bearer ${config.credential}`,
					"content-type": "application/json"
				},
				body: bodyHead + batch.map((e) => e.payload).join(",") + bodyTail
			});
			const { status } = response;
			if (response.ok) {
				const settled = await settle(batch, response);
				backoffLevel = 0;
				lastError = void 0;
				return settled.size === batch.length ? "delivered" : "stop";
			}
			if (status < 400 || status >= 500 || [
				401,
				403,
				429
			].includes(status)) {
				scheduleRetry(`Delivery failed with status ${status}.`, Number(response.headers.get("retry-after")));
				return "stop";
			}
			if (status === 413 && batch.length > 1) return "split";
			lastError = `The batch was refused with status ${status}.`;
			counters.rejected += remove(new Set(batch));
			emit("rejected", batch.length === 1 ? batch[0]?.eventId : void 0, lastError);
			return status === 413 ? "dropped" : "stop";
		} catch (error) {
			scheduleRetry(error instanceof Error ? error.message : "Delivery failed.");
			return "stop";
		} finally {
			for (const entry of batch) inFlight.delete(entry);
		}
	};
	const drain = async () => {
		if (timer) clearTimeout(timer);
		if (retryTimer) clearTimeout(retryTimer);
		timer = null;
		retryTimer = null;
		let limit = MAX_BATCH_EVENTS;
		for (;;) {
			const { batch } = takeBatch(pending(), limit, MAX_BODY_BYTES);
			if (batch.length === 0) break;
			const outcome = await send(batch, false);
			if (outcome === "stop") break;
			if (outcome === "split") limit = Math.floor(batch.length / 2);
			if (outcome === "dropped") limit = MAX_BATCH_EVENTS;
		}
		schedule();
	};
	const flush = () => {
		if (queue.length === 0) return Promise.resolve();
		draining ?? (draining = drain().finally(() => {
			draining = null;
		}));
		return draining;
	};
	const leave = () => {
		for (;;) {
			const fitting = pending().filter((entry) => envelopeBytes + entry.bytes <= MAX_KEEPALIVE_BYTES);
			const room = MAX_KEEPALIVE_BYTES - keepaliveBytes;
			const { batch, bytes } = takeBatch(fitting, MAX_BATCH_EVENTS, room);
			if (batch.length === 0 || bytes > room) return;
			keepaliveBytes += bytes;
			send(batch, true).then(() => {
				keepaliveBytes -= bytes;
				schedule();
			});
		}
	};
	const leaveIfHidden = () => {
		if (document.visibilityState === "hidden") leave();
	};
	const scheduleRetry = (reason, retryAfterS = 0) => {
		counters.retries += 1;
		lastError = reason;
		const base = BACKOFF_STEPS_MS[Math.min(backoffLevel, BACKOFF_STEPS_MS.length - 1)];
		const delay = retryAfterS > 0 && Number.isFinite(retryAfterS) ? Math.min(retryAfterS, MAX_RETRY_AFTER_S) * 1e3 : base * (.8 + .4 * Math.random());
		backoffLevel = Math.min(backoffLevel + 1, BACKOFF_STEPS_MS.length - 1);
		emit("retry_scheduled", void 0, reason);
		if (timer) clearTimeout(timer);
		if (retryTimer) clearTimeout(retryTimer);
		timer = null;
		retryTimer = setTimeout(() => {
			retryTimer = null;
			flush();
		}, delay);
	};
	const diagnostics = () => ({
		queued: queue.length,
		queuedBytes: queueBytes,
		dropped: counters.dropped,
		rejected: counters.rejected,
		conflicts: counters.conflicts,
		sent: counters.sent,
		retries: counters.retries,
		lastError
	});
	if (typeof window !== "undefined") {
		window.addEventListener("pagehide", leave);
		document.addEventListener("visibilitychange", leaveIfHidden);
		if (config.clicks) stopClicks = watchClicks((click) => void capture("clicked", { properties: { ...click } }), config.pagePath);
	}
	return {
		capture,
		actor: currentActor,
		identify,
		logout,
		revokeIdentify,
		flush,
		diagnostics,
		destroy
	};
}
export { createOrrery };
