(() => {
  const statusNode = document.getElementById("surveyResultsStatus");
  const contentNode = document.getElementById("surveyResultsContent");
  if (!statusNode || !contentNode) return;

  const formatNumber = (value) => new Intl.NumberFormat("ar-DZ").format(value);
  const showEmpty = (message) => {
    statusNode.textContent = "غير متصل";
    const wrapper = document.createElement("div");
    wrapper.className = "empty-state";
    const icon = document.createElement("span");
    icon.className = "empty-state-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "▥";
    const body = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = "لا توجد نتائج منشورة بعد";
    const description = document.createElement("p");
    description.textContent = message;
    body.append(title, description);
    wrapper.append(icon, body);
    contentNode.replaceChildren(wrapper);
  };

  fetch("survey-results.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("Survey results unavailable");
      return response.json();
    })
    .then((data) => {
      if (!data || data.status !== "published" ||
          !Number.isInteger(data.responseCount) || data.responseCount < 3 ||
          !Array.isArray(data.categories)) {
        showEmpty("سيظهر هذا القسم بعد اعتماد نتائج مجمعة من مصدر آمن.");
        return;
      }

      const visible = data.categories.filter((item) =>
        item && typeof item.label === "string" &&
        Number.isInteger(item.count) && item.count >= 3 &&
        item.count <= data.responseCount
      );
      if (!visible.length) {
        showEmpty("لا توجد فئات مستوفية لحد النشر الأدنى حالياً.");
        return;
      }

      statusNode.textContent = "نتائج مجمعة";
      const fragment = document.createDocumentFragment();
      const meta = document.createElement("p");
      meta.className = "survey-results-meta";
      meta.textContent = "عدد الردود: " + formatNumber(data.responseCount);
      if (data.period && data.period.from && data.period.to) {
        meta.textContent += " · الفترة: " + data.period.from + " — " + data.period.to;
      }
      fragment.append(meta);

      const grid = document.createElement("div");
      grid.className = "survey-results-grid";
      visible.forEach((item) => {
        const card = document.createElement("article");
        card.className = "survey-result-card";
        const head = document.createElement("div");
        head.className = "survey-result-head";
        const label = document.createElement("span");
        label.textContent = item.label;
        const value = document.createElement("strong");
        const percent = Math.round((item.count / data.responseCount) * 100);
        value.textContent = formatNumber(percent) + "٪";
        head.append(label, value);
        const track = document.createElement("div");
        track.className = "survey-result-track";
        track.setAttribute("role", "img");
        track.setAttribute("aria-label", item.label + ": " + formatNumber(percent) + " بالمئة");
        const fill = document.createElement("div");
        fill.className = "survey-result-fill";
        fill.style.width = percent + "%";
        track.append(fill);
        card.append(head, track);
        grid.append(card);
      });
      fragment.append(grid);
      contentNode.replaceChildren(fragment);
    })
    .catch(() => showEmpty("تعذر تحميل الملخص حالياً. لا توجد بيانات شخصية معروضة."));
})();
