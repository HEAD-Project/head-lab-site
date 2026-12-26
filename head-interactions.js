"use strict";

(() => {
  const framework = document.getElementById("framework");
  const map = framework.querySelector(".engine-map");
  const units = [...map.querySelectorAll("[data-unit]")];
  const panels = units.map(unit => document.getElementById(unit.getAttribute("aria-controls")));
  const routes = map.querySelectorAll("[data-route]");
  const description = map.querySelector(".engine-transfer p");
  const flows = {
    engine: "调度五类智能体，汇总场景、车辆状态、评测指标、训练样本与模型权重。",
    scene: "AutoScene 向 HEAD-Engine 传递场景包与交互脚本。",
    onboard: "AutoOnboard 与 HEAD-Engine 交换测试任务、控制指令、车辆状态和采集数据。",
    data: "归档运行日志与版本索引，向 AutoDiagnose 提供历史案例，向 AutoEvo 提供训练样本。",
    diagnose: "结合历史案例、评测指标与失效事件，向调度核心反馈测试条件，向 AutoEvo 提供缺陷定位依据。",
    evo: "结合缺陷定位、训练样本与评测反馈，向 HEAD-Engine 返回模型权重和进化配置。"
  };
  let current = -1;
  function choose(index) {
    if (current === index) return;
    const key = units[index].dataset.unit;
    units.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === index));
      panels[i].hidden = i !== index;
    });
    for (const route of routes) {
      route.classList.toggle("is-linked", route.dataset.route.split(" ").includes(key));
    }
    description.textContent = flows[key];
    current = index;
  }
  units.forEach((unit, i) => {
    panels[i].querySelector("details").open = true;
    unit.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse" && !framework.querySelector(".workbench-grid :focus")) choose(i);
    });
    unit.addEventListener("focus", () => choose(i));
    unit.addEventListener("click", () => {
      choose(i);
      panels[i].querySelector("details").open = true;
      const hash = "#" + panels[i].id;
      if (location.hash !== hash) history.replaceState(history.state, "", hash);
      if (panels[i].getBoundingClientRect().top > innerHeight - 140) {
        panels[i].scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
    unit.addEventListener("keydown", e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const next = { ArrowLeft: (i + units.length - 1) % units.length, ArrowRight: (i + 1) % units.length,
        Home: 0, End: units.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      units[next].focus({ preventScroll: true });
    });
  });
  // Respect direct links and search results even when the requested panel was hidden.
  function restoreUnit() {
    const i = panels.findIndex(panel => "#" + panel.id === location.hash);
    if (i >= 0) choose(i);
    else if (current < 0) choose(0);
  }
  framework.querySelector(".architecture-image").hidden = true;
  map.hidden = false;
  framework.classList.add("is-interactive");
  restoreUnit();
  window.addEventListener("hashchange", restoreUnit);
  framework.addEventListener("pointerleave", e => {
    if (e.pointerType === "mouse" && !framework.contains(document.activeElement)) restoreUnit();
  });

  // The four abscissas denote stages. Vertical distances are linear in model size.
  const track = document.querySelector(".history-track");
  const phases = [...track.querySelectorAll(".history-phase")];
  const scales = phases.map(phase => phase.querySelector(".phase-heading strong").textContent.trim());
  const values = scales.map(value => parseFloat(value));
  const maximum = Math.max(...values);
  const chart = document.createElement("div");
  chart.className = "phase-trend";
  chart.setAttribute("aria-hidden", "true");
  const points = values.map((v, i) => [100 * (i + .5) / values.length, 100 - v / maximum * 72]);
  const line = "M" + points.map(point => point.join(" ")).join("L");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.innerHTML = '<defs><linearGradient x1="0" y1="0" x2="0" y2="1" id="scale-area">' +
    '<stop stop-color="#49c6ad" stop-opacity=".28"/><stop offset="1" stop-color="#49c6ad" stop-opacity=".05"/>' +
    '</linearGradient></defs><path d="' + line + 'V100H' + points[0][0] + 'Z" fill="url(#scale-area)"/>' +
    '<path d="' + line + '" vector-effect="non-scaling-stroke" stroke-width="2.3" stroke="#138477" fill="none"/>';
  chart.append(svg);
  phases.forEach((phase, i) => {
    const dot = document.createElement("span");
    dot.style.left = points[i][0] + "%";
    dot.style.top = points[i][1] + "%";
    dot.textContent = scales[i];
    phase.style.setProperty("--size-ratio", values[i] / maximum);
    chart.append(dot);
  });
  track.prepend(chart);
  track.classList.add("has-chart");

  // The four descriptions and the inner feedback loop share one active step.
  const steps = document.querySelectorAll(".experiment-steps li");
  const nodes = document.querySelectorAll(".loop-captions g");
  const edges = document.querySelectorAll(".loop-cycle path");
  function showStep(n) {
    steps.forEach((step, i) => {
      for (const part of [step, nodes[i], edges[i]]) part.classList.toggle("is-current", i === n);
    });
  }
  steps.forEach((step, i) => {
    for (const element of [step, nodes[i]]) {
      element.addEventListener("pointerenter", () => showStep(i));
      element.addEventListener("click", () => showStep(i));
    }
  });
  document.querySelector(".experiment").addEventListener("pointerleave", () => showStep(-1));
})();
