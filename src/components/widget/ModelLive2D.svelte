<script lang="ts">
	import { onMount } from "svelte";
	import { modelLive2DConfig } from "../../config";

	type Api = { stageSlideOut: () => void; tipsMessage: (m: string, d?: number) => void };

	// 换一个 key：老版本失败时也把标记写进了 localStorage，导致按钮再也不出现
	const KEY = "lingyin.oml2d.v2";
	const TIMEOUT = 120000; // 1.4MB 正常几秒就好，留足余量

	let mounted = false;
	let showButton = false;
	let loading = false;
	let loaded = false;
	let hint = "";
	let progress = 0;
	let api: Api | null = null;
	let pollTimer = 0;

	function withBase(p: string) {
		const base = import.meta.env.BASE_URL || "/";
		if (/^https?:/.test(p)) return p;
		return `${base.replace(/\/$/, "")}/${p.replace(/^\//, "")}`;
	}

	function hasWebGL() {
		try {
			const c = document.createElement("canvas");
			return !!(c.getContext("webgl2") || c.getContext("webgl") || c.getContext("experimental-webgl"));
		} catch {
			return false;
		}
	}

	function fail(msg: string) {
		loading = false;
		loaded = false;
		localStorage.removeItem(KEY);
		showButton = true;
		hint = msg;
	}

	// 轮询确认真的画出来了（canvas 有高度且落在视口里），避免「动画卡在屏幕外」或加载失败后一直黑着
	function startWatch() {
		const started = Date.now();
		let fixes = 0;
		clearInterval(pollTimer);
		pollTimer = window.setInterval(() => {
			if (loaded) return clearInterval(pollTimer);
			try {
				const got = performance
					.getEntriesByType("resource")
					.filter((r) => r.name.includes("atri"))
					.reduce((a, r: any) => a + (r.transferSize || 0), 0);
				progress = Math.min(99, Math.round((got / 1500000) * 100));
			} catch {}
			const canvas = document.querySelector("canvas");
			if (canvas) {
				const rect = canvas.getBoundingClientRect();
				const sized = rect.width > 40 && rect.height > 40;
				const visible = rect.top < window.innerHeight - 40 && rect.bottom > 40;
				if (sized && visible) {
					(window as any).oml2d = api;
			loaded = true;
					loading = false;
					showButton = false;
					hint = "";
					localStorage.setItem(KEY, "on");
					clearInterval(pollTimer);
					return;
				}
				// 画出来但停在屏幕外：多半是滑入动画没跑（某些浏览器/减弱动画设置），直接摆正
				if (sized && !visible && fixes < 3) {
					fixes++;
					const stage = canvas.parentElement as HTMLElement | null;
					if (stage) {
						stage.style.animation = "none";
						stage.style.transform = "translateY(0)";
						stage.style.opacity = "1";
					}
				}
			}
			if (Date.now() - started > TIMEOUT) {
				clearInterval(pollTimer);
				fail("看板娘没能出来：可能是网络太慢、或者浏览器把脚本拦了（广告拦截插件）。再点一次试试？");
			}
		}, 500);
	}

	async function summon() {
		if (loading || loaded) return;
		hint = "";
		if (!hasWebGL()) {
			fail("你的浏览器当前禁用了 WebGL（硬件加速），看板娘需要它。开启后再试。");
			return;
		}
		loading = true;
		showButton = false;
		try {
			const { loadOml2d } = await import("oh-my-live2d");
			const cfg = modelLive2DConfig;
			api = loadOml2d({
				dockedPosition: cfg.position === "right" ? "right" : "left",
				mobileDisplay: cfg.mobileDisplay,
				primaryColor: cfg.primaryColor || "#33a6dc",
				sayHello: false,
				menus: {
					items: [
						{
							id: "about-model",
							icon: "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ffffff'%3E%3Cpath d='M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z'/%3E%3C/svg%3E",
							title: "关于看板娘",
							onClick() {
								window.location.href = withBase(cfg.aboutLink || "/about/");
							},
						},
						{
							id: "hide-model",
							icon: "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ffffff'%3E%3Cpath d='M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27z'/%3E%3C/svg%3E",
							title: "收起来",
							onClick() {
								api?.stageSlideOut();
								clearInterval(pollTimer);
								localStorage.removeItem(KEY);
								loaded = false;
								loading = false;
								showButton = true;
							},
						},
					],
				},
				models: [
					{
						name: cfg.modelName || "大肥鱼",
						path: withBase(cfg.modelPath),
						scale: cfg.scale ?? 0.065,
						position: cfg.positionXY ?? [0, 0],
						stageStyle: { width: cfg.stageWidth ?? 320, height: cfg.stageHeight ?? 430 },
					},
				],
				tips: {
					idleTips: {
						message: cfg.tips && cfg.tips.length ? cfg.tips : ["今天也要好好写东西呀～"],
						interval: 45000,
					},
					welcomeTips: { duration: 5000 },
				},
				statusBar: { disable: cfg.showStatusBar === false },
			});
			startWatch();
		} catch (err) {
			console.error("[看板娘] 引擎加载失败", err);
			fail("引擎脚本没加载成功（可能是网络或广告拦截插件拦了 /_astro/*.js）。刷新再试一次？");
		}
	}

	onMount(() => {
		mounted = true;
		if (!modelLive2DConfig.enable) return;
		if (window.matchMedia("(max-width: 1023px)").matches) return;

		if (modelLive2DConfig.autoLoad || localStorage.getItem(KEY) === "on") {
			const start = () => {
				if ("requestIdleCallback" in window) {
					(requestIdleCallback as any)(() => summon(), { timeout: 5000 });
				} else {
					setTimeout(summon, 1500);
				}
			};
			if (document.readyState === "complete") start();
			else window.addEventListener("load", start, { once: true });
		} else {
			showButton = true;
		}
		return () => clearInterval(pollTimer);
	});
</script>

{#if mounted}
	{#if loading}
		<div class="model-summon model-summon--loading" role="status">
			<span class="model-summon-emoji">🌊</span>
			<span class="model-summon-text">正在唤醒 ATRI…{progress > 0 ? ` ${progress}%` : "（首次约 1.4MB）"}</span>
		</div>
	{:else if showButton}
		<button class="model-summon" type="button" on:click={summon} aria-label="召唤看板娘" title="点我召唤看板娘">
			<span class="model-summon-emoji">🐳</span>
			<span class="model-summon-text">{loaded ? "再召唤一次" : "召唤看板娘"}</span>
		</button>
	{/if}
	{#if hint}
		<div class="model-hint">
			<span>{hint}</span>
			<button type="button" aria-label="关闭提示" on:click={() => (hint = "")}>×</button>
		</div>
	{/if}
{/if}

<style>
	/* 气泡默认会被模型盖住，抬到画布之上 */
	:global(.oml2d-tips) {
		z-index: 10001 !important;
	}
	.model-summon {
		position: fixed;
		left: 18px;
		bottom: 18px;
		z-index: 9998;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px 8px 10px;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.6);
		background: rgba(255, 255, 255, 0.9);
		backdrop-filter: blur(10px);
		box-shadow: 0 6px 20px rgba(60, 110, 160, 0.18);
		cursor: pointer;
		font-size: 13px;
		color: #2b4a63;
		transition: transform 0.18s ease, box-shadow 0.18s ease;
	}
	.model-summon:hover {
		transform: translateY(-2px);
		box-shadow: 0 10px 26px rgba(60, 110, 160, 0.26);
	}
	.model-summon--loading {
		cursor: progress;
	}
	.model-summon--loading .model-summon-emoji {
		animation: model-bob 1.4s ease-in-out infinite;
	}
	.model-summon-emoji {
		font-size: 18px;
		line-height: 1;
	}
	.model-hint {
		position: fixed;
		left: 18px;
		bottom: 70px;
		z-index: 9999;
		max-width: 320px;
		display: flex;
		align-items: flex-start;
		gap: 8px;
		padding: 10px 12px;
		border-radius: 12px;
		background: rgba(43, 74, 99, 0.95);
		color: #fff;
		font-size: 12px;
		line-height: 1.5;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
	}
	.model-hint button {
		background: transparent;
		border: 0;
		color: #fff;
		font-size: 14px;
		cursor: pointer;
		opacity: 0.7;
	}
	@keyframes model-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}
	@media (max-width: 1023px) {
		.model-summon,
		.model-hint {
			display: none;
		}
	}
</style>
