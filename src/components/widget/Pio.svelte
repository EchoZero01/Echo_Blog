<script>
import { onDestroy, onMount } from "svelte";
import { pioConfig } from "@/config";

// 将配置转换为 Pio 插件需要的格式
const base = import.meta.env.BASE_URL || "/";
const withBase = (p) => (p.startsWith(base) ? p : base + p.replace(/^\//, ""));

const pioOptions = {
	mode: pioConfig.mode,
	hidden: pioConfig.hiddenOnMobile,
	content: pioConfig.dialog || {},
	model: (pioConfig.models || ["/pio/models/pio/model.json"]).map(withBase),
};

// 全局Pio实例引用
let pioInstance = null;
let pioInitialized = false;
let pioContainer;
let pioCanvas;

// 样式已通过 Layout.astro 静态引入，无需动态加载

// 等待 DOM 加载完成后再初始化 Pio
function initPio() {
	if (typeof window !== "undefined" && typeof Paul_Pio !== "undefined") {
		try {
			// 确保DOM元素存在
			if (pioContainer && pioCanvas && !pioInitialized) {
				// 旧版插件点了「关闭」会把 posterGirl 记成 0 存进 localStorage，
				// 之后换成别的模型再换回来就永远被当成隐藏状态 —— 每次启用都把它清掉，重新出现。
				try { localStorage.removeItem("posterGirl"); } catch {}
				pioInstance = new Paul_Pio(pioOptions);
				pioInitialized = true;
				console.log("Pio initialized successfully (Svelte)");
			} else if (!pioContainer || !pioCanvas) {
				console.warn("Pio DOM elements not found, retrying...");
				setTimeout(initPio, 100);
			}
		} catch (e) {
			console.error("Pio initialization error:", e);
		}
	} else {
		// 如果 Paul_Pio 还未定义，稍后再试
		setTimeout(initPio, 100);
	}
}

// 样式已通过 Layout.astro 静态引入，无需动态加载函数

// 加载必要的脚本
function loadPioAssets() {
	if (typeof window === "undefined") return;

	// 样式已通过 Layout.astro 静态引入

	// 加载JS脚本
	const loadScript = (src, id) => {
		return new Promise((resolve, reject) => {
			if (document.querySelector(`#${id}`)) {
				resolve();
				return;
			}
			const script = document.createElement("script");
			script.id = id;
			script.src = src;
			script.onload = resolve;
			script.onerror = reject;
			document.head.appendChild(script);
		});
	};

	// 按顺序加载脚本
	loadScript(withBase("/pio/static/l2d.js"), "pio-l2d-script")
		.then(() => loadScript(withBase("/pio/static/pio.js"), "pio-main-script"))
		.then(() => {
			// 脚本加载完成后初始化
			setTimeout(initPio, 100);
		})
		.catch((error) => {
			console.error("Failed to load Pio scripts:", error);
		});
}

// 样式已通过 Layout.astro 静态引入，无需页面切换监听

onMount(() => {
	if (!pioConfig.enable) return;

	// 看板娘模型有两三 MB，等首屏闲下来再加载，别跟首图抢带宽。
	// 不能只挂 window load：网络慢时整页 load 可能几十秒都不触发（图片还在下），
	// 那样脚本永远不会注入，看板娘就一直不出来。这里用定时器兜底，load 来了也能提前开始。
	let started = false;
	let fallbackTimer = null;
	const start = () => {
		if (started) return;
		started = true;
		if (fallbackTimer) clearTimeout(fallbackTimer);
		window.removeEventListener("load", start);
		if ("requestIdleCallback" in window) {
			requestIdleCallback(() => loadPioAssets(), { timeout: 4000 });
		} else {
			setTimeout(loadPioAssets, 1200);
		}
	};
	if (document.readyState === "complete") start();
	else {
		window.addEventListener("load", start, { once: true });
		fallbackTimer = setTimeout(start, 3000); // PIO_FALLBACK
	}
});

onDestroy(() => {
	// Svelte 组件销毁时不需要清理 Pio 实例
	// 因为我们希望它在页面切换时保持状态
	console.log("Pio Svelte component destroyed (keeping instance alive)");
});
</script>

{#if pioConfig.enable}
  <div class={`pio-container ${pioConfig.position || 'right'}`} bind:this={pioContainer}>
    <div class="pio-action"></div>
    <canvas 
      id="pio" 
      bind:this={pioCanvas}
      width={pioConfig.width || 280} 
      height={pioConfig.height || 250}
    ></canvas>
  </div>
{/if}

<style>
  /* 收起状态的小圆按钮原本有一半在屏幕外，拉回屏内好看见 */
  :global(.pio-container.left .pio-show) {
    left: 0.6em;
  }
  :global(.pio-container.right .pio-show) {
    right: 0.6em;
    left: auto;
  }
  /* Pio 相关样式将通过外部CSS文件加载 */
</style>