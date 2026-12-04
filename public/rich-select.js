// Rich select: enhances a native <select> with logo, description, and configuration status.
// The native select stays the source of truth; this component syncs both ways and dispatches 'change' on the select.

(function () {
  // Provider metadata: logo monogram color, name, description (description in French for i18n)
  const PROVIDER_META = {
    gemini: { logo: "🔵", color: "#4285F4", desc: "Gratuit avec Google" },
    openai: { logo: "🤖", color: "#10A37F", desc: "ChatGPT et GPT-4" },
    anthropic: { logo: "🧠", color: "#9F7AEA", desc: "Claude" },
    mistral: { logo: "✨", color: "#F97316", desc: "Modèles français" },
    openrouter: { logo: "🌐", color: "#0EA5E9", desc: "Accès à plusieurs modèles" },
    ollama: { logo: "💻", color: "#6366F1", desc: "IA locale sur votre ordinateur" },
    custom: { logo: "⚙️", color: "#64748B", desc: "Service personnalisé" },
    chrome: { logo: "🎙️", color: "#FF9800", desc: "Reconnaissance vocale Google (gratuit)" },
    local: { logo: "🔒", color: "#10B981", desc: "Sur votre ordinateur" },
  };

  function getProviderLogo(value) {
    const meta = PROVIDER_META[value];
    if (!meta) return "•";
    return meta.logo;
  }

  function getProviderColor(value) {
    const meta = PROVIDER_META[value];
    if (!meta) return "#6B7280";
    return meta.color;
  }

  function getProviderDesc(value) {
    const meta = PROVIDER_META[value];
    if (!meta) return "";
    // Use i18n translation if available
    const desc = meta.desc;
    if (typeof window !== "undefined" && window.I18N_PACKS && window.I18N_PACKS[window.LANG]) {
      const translations = window.I18N_PACKS[window.LANG].strings;
      return translations && translations[desc] ? translations[desc] : desc;
    }
    return desc;
  }

  window.richSelect = function (selectElement, { isConfigured = () => false, translations = {} } = {}) {
    if (!selectElement || selectElement.tagName !== "SELECT") return;

    const container = document.createElement("div");
    container.className = "rich-select-container";
    selectElement.parentElement.insertBefore(container, selectElement);
    container.appendChild(selectElement);

    const label = document.createElement("button");
    label.type = "button";
    label.className = "rich-select-label";
    label.setAttribute("aria-haspopup", "listbox");
    label.setAttribute("aria-expanded", "false");

    const labelContent = document.createElement("div");
    labelContent.className = "rich-select-label-content";
    label.appendChild(labelContent);

    const dropdown = document.createElement("div");
    dropdown.className = "rich-select-dropdown";
    dropdown.setAttribute("role", "listbox");
    container.appendChild(label);
    container.appendChild(dropdown);

    // Hide the native select visually but keep it in the DOM
    selectElement.style.position = "absolute";
    selectElement.style.opacity = "0";
    selectElement.style.pointerEvents = "none";

    function renderLabel() {
      const value = selectElement.value;
      const option = selectElement.querySelector(`option[value="${value}"]`);
      const text = option ? option.textContent : "";
      const isConfig = isConfigured(value);

      labelContent.innerHTML = `
        <div class="rich-select-logo" style="background-color: ${getProviderColor(value)}">
          ${getProviderLogo(value)}
        </div>
        <div class="rich-select-label-text">
          <div class="rich-select-label-name">${text}</div>
          <div class="rich-select-label-desc">${getProviderDesc(value)}</div>
        </div>
        ${isConfig ? '<div class="rich-select-dot"></div>' : ""}
      `;
    }

    function renderDropdown() {
      dropdown.innerHTML = "";
      const value = selectElement.value;

      for (const option of selectElement.options) {
        if (option.hidden) continue;

        const item = document.createElement("div");
        item.className = "rich-select-item";
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", option.value === value ? "true" : "false");
        item.dataset.value = option.value;

        const isConfig = isConfigured(option.value);
        item.classList.toggle("rich-select-configured", isConfig);

        item.innerHTML = `
          <div class="rich-select-logo" style="background-color: ${getProviderColor(option.value)}">
            ${getProviderLogo(option.value)}
          </div>
          <div class="rich-select-item-text">
            <div class="rich-select-item-name">${option.textContent}</div>
            <div class="rich-select-item-desc">${getProviderDesc(option.value)}</div>
          </div>
          <div class="rich-select-item-status">
            ${isConfig ? '<div class="rich-select-dot"></div>' : ""}
            ${option.value === value ? '<div class="rich-select-check">✓</div>' : ""}
          </div>
        `;

        item.addEventListener("click", () => {
          selectElement.value = option.value;
          selectElement.dispatchEvent(new Event("change", { bubbles: true }));
          close();
        });

        dropdown.appendChild(item);
      }
    }

    function open() {
      dropdown.classList.add("rich-select-open");
      label.setAttribute("aria-expanded", "true");
      renderDropdown();
      setTimeout(() => {
        const selected = dropdown.querySelector('[aria-selected="true"]');
        if (selected) selected.scrollIntoView({ block: "nearest" });
      }, 0);
    }

    function close() {
      dropdown.classList.remove("rich-select-open");
      label.setAttribute("aria-expanded", "false");
    }

    function toggle() {
      if (dropdown.classList.contains("rich-select-open")) {
        close();
      } else {
        open();
      }
    }

    // Keyboard navigation
    let highlightedIndex = -1;

    function highlightItem(index) {
      const items = dropdown.querySelectorAll(".rich-select-item");
      if (index < 0 || index >= items.length) return;

      items.forEach((item, i) => {
        item.classList.toggle("rich-select-highlighted", i === index);
        if (i === index) item.scrollIntoView({ block: "nearest" });
      });
      highlightedIndex = index;
    }

    function selectHighlighted() {
      if (highlightedIndex >= 0) {
        const items = dropdown.querySelectorAll(".rich-select-item");
        items[highlightedIndex].click();
      }
    }

    label.addEventListener("click", toggle);

    label.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
        setTimeout(() => {
          if (dropdown.classList.contains("rich-select-open")) {
            highlightItem(0);
          }
        }, 0);
      } else if (e.key === "Escape") {
        close();
      }
    });

    dropdown.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        highlightItem(highlightedIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        highlightItem(highlightedIndex - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        selectHighlighted();
      } else if (e.key === "Escape") {
        e.preventDefault();
        close();
        label.focus();
      } else if (e.key.length === 1 && /[a-z0-9]/i.test(e.key)) {
        // First-letter typeahead
        e.preventDefault();
        const items = dropdown.querySelectorAll(".rich-select-item");
        const currentIndex = highlightedIndex >= 0 ? highlightedIndex : -1;
        const letter = e.key.toLowerCase();

        for (let i = currentIndex + 1; i < items.length; i++) {
          const text = items[i].querySelector(".rich-select-item-name").textContent.toLowerCase();
          if (text.startsWith(letter)) {
            highlightItem(i);
            return;
          }
        }

        for (let i = 0; i <= currentIndex; i++) {
          const text = items[i].querySelector(".rich-select-item-name").textContent.toLowerCase();
          if (text.startsWith(letter)) {
            highlightItem(i);
            return;
          }
        }
      }
    });

    document.addEventListener("click", (e) => {
      if (!container.contains(e.target)) {
        close();
      }
    });

    // Watch for select changes (programmatic)
    const observer = new MutationObserver(() => {
      renderLabel();
      if (dropdown.classList.contains("rich-select-open")) {
        renderDropdown();
      }
    });

    observer.observe(selectElement, {
      attributes: true,
      subtree: true,
      childList: true,
      attributeFilter: ["value"],
    });

    // Initial render
    renderLabel();
    renderDropdown();

    return { close, open, toggle };
  };
})();
