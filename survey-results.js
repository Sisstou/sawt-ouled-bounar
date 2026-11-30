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

  const isISODate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + "T00:00:00Z");
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };

  fetch("survey-results.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("Survey results unavailable");
      return response.json();
    })
    .then((data) => {
      if (!data || data.status !== "published" ||
          !Number.isSafeInteger(data.responseCount) || data.responseCount < 3 ||
          !Array.isArray(data.categories)) {
        showEmpty("سيظهر هذا القسم بعد اعتماد نتائج مجمعة من مصدر آمن.");
        return;
      }

      const seenLabels = new Set();
      const validCategories = data.categories.filter((item) => {
        if (!item || typeof item.label !== "string" || !item.label.trim() ||
            !Number.isSafeInteger(item.count) || item.count < 3 ||
            item.count > data.responseCount || seenLabels.has(item.label.trim())) {
          return false;
        }
        seenLabels.add(item.label.trim());
        return true;
      });

      const totalCategoryCount = validCategories.reduce((sum, item) => sum + item.count, 0);
      if (!validCategories.length || totalCategoryCount > data.responseCount) {
        showEmpty("تعذر اعتماد الملخص: راجع الأعداد وتأكد أنها لسؤال اختيار واحد.");
        return;
      }

      const period = data.period;
      const hasValidPeriod = period && isISODate(period.from) &&
        isISODate(period.to) && period.from <= period.to;

      statusNode.textContent = "نتائج مجمعة";
      const fragment = document.createDocumentFragment();
      const meta = document.createElement("p");
      meta.className = "survey-results-meta";
      meta.textContent = "عدد الردود: " + formatNumber(data.responseCount);
      if (hasValidPeriod) {
        meta.textContent += " · الفترة: " + period.from + " — " + period.to;
      }
      fragment.append(meta);

      const grid = document.createElement("div");
      grid.className = "survey-results-grid";
      validCategories.forEach((item) => {
        const card = document.createElement("article");
        card.className = "survey-result-card";
        const head = document.createElement("div");
        head.className = "survey-result-head";
        const label = document.createElement("span");
        label.textContent = item.label.trim();
        const value = document.createElement("strong");
        const percent = Math.round((item.count / data.responseCount) * 100);
        value.textContent = formatNumber(percent) + "٪";
        head.append(label, value);
        const track = document.createElement("div");
        track.className = "survey-result-track";
        track.setAttribute("role", "img");
        track.setAttribute("aria-label", item.label.trim() + ": " + formatNumber(percent) + " بالمئة");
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
