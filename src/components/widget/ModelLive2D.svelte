<script lang="ts">
	import { onMount } from "svelte";
	import { modelLive2DConfig } from "../../config";

	type Api = { tipsMessage: (m: string) => void; stageSlideOut: () => void };

	let mounted = false;
	let showButton = false;
	let loading = false;
	let loaded = false;
	let api: Api | null = null;

	const KEY = "lingyin.oml2d";

	function withBase(p: string) {
		const base = import.meta.env.BASE_URL || "/";
		if (/^https?:/.test(p)) return p;
		return `${base.replace(/\/$/, "")}/${p.replace(/^\//, "")}`;
	}

	async function summon() {
		if (loading || loaded) return;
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
							icon: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2024%2024'%20fill%3D'%2523ffffff'%3E%3Cpath%20d%3D'M11%207h2v2h-2zm0%204h2v6h-2zm1-9C6.48%202%202%206.48%202%2012s4.48%2010%2010%2010%2010-4.48%2010-10S17.52%202%2012%202z'%2F%3E%3C%2Fsvg%3E",
							title: "关于看板娘",
							onClick() {
								window.location.href = withBase(cfg.aboutLink || "/about/");
							},
						},
						{
							id: "hide-model",
							icon: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2024%2024'%20fill%3D'%2523ffffff'%3E%3Cpath%20d%3D'M12%207c2.76%200%205%202.24%205%205%200%20.65-.13%201.26-.36%201.83l2.92%202.92c1.51-1.26%202.7-2.89%203.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4%200-2.74.25-3.98.7l2.16%202.16C10.74%207.13%2011.35%207%2012%207zM2%204.27l2.28%202.28.46.46C3.08%208.3%201.78%2010.02%201%2012c1.73%204.39%206%207.5%2011%207.5%201.55%200%203.03-.3%204.38-.84l.42.42L19.73%2022%2021%2020.73%203.27%203%202%204.27z'%2F%3E%3C%2Fsvg%3E",
							title: "收起来",
							onClick() {
								api?.stageSlideOut();
								localStorage.removeItem(KEY);
								loaded = false;
								showButton = true;
							},
						},
					],
				},
				models: [
					{
						name: cfg.modelName || "大肥鱼",
						path: withBase(cfg.modelPath),
						scale: cfg.scale ?? 0.22,
						position: cfg.positionXY ?? [0, 60],
						stageStyle: { width: cfg.stageWidth ?? 320, height: cfg.stageHeight ?? 420 },
					},
				],
				tips: {
					idleTips: {
						message: cfg.tips && cfg.tips.length ? cfg.tips : ["今天也要好好写东西呀～"],
						interval: 15000,
					},
					welcomeTips: { duration: 6000 },
				},
				statusBar: { disable: cfg.showStatusBar === false },
			});
			loaded = true;
			localStorage.setItem(KEY, "on");
		} catch (err) {
			console.error("[看板娘] 加载失败", err);
			showButton = true;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		mounted = true;
		if (!modelLive2DConfig.enable) return;
		if (window.matchMedia("(max-width: 1023px)").matches) return;

		const remembered = localStorage.getItem(KEY) === "on";
		if (modelLive2DConfig.autoLoad || remembered) {
			// 等首屏彻底画完再上，别抢带宽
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
	});
</script>

{#if mounted && showButton}
	<button class="model-summon" type="button" on:click={summon} aria-label="召唤看板娘" title="点我召唤大肥鱼">
		<span class="model-summon-emoji">🐳</span>
		<span class="model-summon-text">召唤看板娘</span>
	</button>
{/if}

<style>
	.model-summon {
		position: fixed;
		left: 18px;
		bottom: 18px;
		z-index: 60;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 8px 14px 8px 10px;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.6);
		background: rgba(255, 255, 255, 0.86);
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
	.model-summon-emoji {
		font-size: 18px;
		line-height: 1;
	}
	@media (max-width: 1023px) {
		.model-summon {
			display: none;
		}
	}
</style>
