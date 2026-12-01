/* Public news renderer. Content is maintained in news.json. */
(() => {
  "use strict";
  const container = document.getElementById("newsList");
  if (!container) return;

  const showMessage = (title, message) => {
    const wrapper = document.createElement("div");
    wrapper.className = "news-empty";
    const icon = document.createElement("span");
    icon.className = "news-empty-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "📰";
    const content = document.createElement("div");
    const heading = document.createElement("h3");
    heading.textContent = title;
    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    content.append(heading, paragraph);
    wrapper.append(icon, content);
    container.replaceChildren(wrapper);
  };

  const isISODate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + "T00:00:00Z");
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };

  const isPublishableItem = (item) =>
    item && item.published === true &&
    typeof item.title === "string" && item.title.trim().length > 0 && item.title.length <= 160 &&
    typeof item.summary === "string" && item.summary.trim().length > 0 && item.summary.length <= 700 &&
    isISODate(item.date) &&
    (item.category === undefined ||
      (typeof item.category === "string" && item.category.trim().length > 0 && item.category.length <= 50));

  fetch("news.json", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("News feed unavailable");
      return response.json();
    })
    .then(items => {
      if (!Array.isArray(items)) throw new Error("Invalid news feed");
      const published = items
        .filter(isPublishableItem)
        .sort((a, b) => b.date.localeCompare(a.date));

      if (!published.length) {
        showMessage("لا توجد أخبار منشورة حالياً", "ستظهر هنا الأخبار والإعلانات بعد مراجعتها واعتمادها من إدارة المبادرة.");
        return;
      }

      const fragment = document.createDocumentFragment();
      published.forEach(item => {
        const article = document.createElement("article");
        article.className = "news-card";
        const meta = document.createElement("p");
        meta.className = "news-meta";
        meta.textContent = [item.category, item.date].filter(Boolean).join(" · ");
        const heading = document.createElement("h3");
        heading.textContent = item.title.trim();
        const summary = document.createElement("p");
        summary.textContent = item.summary.trim();
        article.append(meta, heading, summary);
        fragment.append(article);
      });
      container.replaceChildren(fragment);
    })
    .catch(() => {
      showMessage("تعذّر تحميل الأخبار", "يمكنك المحاولة لاحقاً. لم يتم تحميل أي بيانات شخصية.");
    });
})();
