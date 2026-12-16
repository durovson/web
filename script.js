

    if (document.documentElement.dataset.demo === "arena") {
      const frame = document.createElement("iframe");
      frame.title = "NOTAPES Arena";
      frame.className = "standalone-demo";
      frame.src = "arena-demo.html";
      document.body.append(frame);
    } else {
      const colorScheme = document.querySelector('meta[name="color-scheme"]');
      const themeColor = document.querySelector('meta[name="theme-color"]');
      const themeToggle = document.querySelector(".theme-toggle");
      const systemTheme = matchMedia("(prefers-color-scheme: dark)");
      const fullMotion = matchMedia("(prefers-reduced-motion: no-preference)");
      let themeFrame;
      let themeTransition;
      let pendingTheme;

      function syncThemeToggle() {
        const root = document.documentElement;
        root.setAttribute("data-theme-changing", "");
        cancelAnimationFrame(themeFrame);
        themeFrame = requestAnimationFrame(() => {
          themeFrame = requestAnimationFrame(() => root.removeAttribute("data-theme-changing"));
        });

        const dark = colorScheme.content === "dark" || (colorScheme.content === "light dark" && systemTheme.matches);
        root.dataset.ncTheme = dark ? "dark" : "light";
        themeToggle.setAttribute("aria-pressed", String(dark));
        themeToggle.title = dark ? "Включить светлую тему" : "Включить тёмную тему";
        themeColor.content = dark ? "#1c1c1e" : "#f4f4f5";
      }

      function watchMedia(query, listener) {
        if (typeof query.addEventListener === "function") query.addEventListener("change", listener);
        else if (typeof query.addListener === "function") query.addListener(listener);
      }

      syncThemeToggle();
      themeToggle.hidden = false;
      watchMedia(systemTheme, syncThemeToggle);
      watchMedia(fullMotion, () => {
        if (!fullMotion.matches) themeTransition?.skipTransition();
      });

      function applyTheme(dark) {
        const override = dark !== systemTheme.matches;
        colorScheme.content = override ? (dark ? "dark" : "light") : "light dark";

        try {
          if (override) localStorage.setItem("notcollective-theme", colorScheme.content);
          else localStorage.removeItem("notcollective-theme");
        } catch {}

        syncThemeToggle();
      }

      function showRequestedTheme() {
        if (themeTransition || pendingTheme === undefined) return;

        const currentDark = themeToggle.getAttribute("aria-pressed") === "true";
        if (pendingTheme === currentDark) {
          pendingTheme = undefined;
          return;
        }

        const update = () => {
          const dark = pendingTheme;
          pendingTheme = undefined;
          if (dark !== (themeToggle.getAttribute("aria-pressed") === "true")) applyTheme(dark);
        };

        if (!fullMotion.matches || !document.startViewTransition || document.hidden || matchMedia("(pointer: coarse)").matches) {
          update();
          return;
        }

        const root = document.documentElement;
        const button = themeToggle.getBoundingClientRect();
        const x = button.left + button.width / 2;
        const y = button.top + button.height / 2;
        const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        root.style.setProperty("--theme-reveal-origin", `${x}px ${y}px`);
        root.style.setProperty("--theme-reveal-radius", `${radius}px`);
        root.setAttribute("data-theme-reveal", "");

        let transition;
        try { transition = document.startViewTransition(update); } catch {
          root.removeAttribute("data-theme-reveal");
          update();
          return;
        }
        themeTransition = transition;
        transition.ready.catch(() => {});

        const clearReveal = () => {
          themeTransition = undefined;
          root.removeAttribute("data-theme-reveal");
          root.style.removeProperty("--theme-reveal-origin");
          root.style.removeProperty("--theme-reveal-radius");
          showRequestedTheme();
        };
        transition.finished.then(clearReveal, clearReveal);
      }

      themeToggle.addEventListener("click", () => {
        const currentDark = themeToggle.getAttribute("aria-pressed") === "true";
        pendingTheme = !(pendingTheme ?? currentDark);
        showRequestedTheme();
      });

      window.addEventListener("storage", (event) => {
        if (event.key !== "notcollective-theme" && event.key !== null) return;

        const saved = event.newValue;
        colorScheme.content = saved === "light" || saved === "dark" ? saved : "light dark";
        syncThemeToggle();
      });

      function enableSmoothNavigation(event) {
        if (!event.target.closest('a[href^="#"]')) return;
        document.documentElement.setAttribute("data-smooth-navigation", "");
        document.removeEventListener("click", enableSmoothNavigation);
      }
      document.addEventListener("click", enableSmoothNavigation);

      const nav = document.querySelector(".site-nav");
      const menu = document.querySelector("#site-menu");
      const menuButton = document.querySelector(".menu-toggle");
      const narrowHeader = matchMedia("(max-width: 50rem)");
      const projectNavigation = document.querySelector(".project-navigation");
      const projectToggle = projectNavigation.querySelector(".project-toggle");
      const projectMenu = document.querySelector("#project-menu");

      if (typeof menu.showPopover === "function") {
        function setMobileProjects(open) {
          projectMenu.inert = !open;
          projectToggle.setAttribute("aria-expanded", String(open));
        }

        function adaptMenu() {
          if (narrowHeader.matches) {
            menu.setAttribute("popover", "auto");
            menuButton.setAttribute("popovertarget", menu.id);
            menuButton.setAttribute("aria-expanded", "false");
            projectMenu.removeAttribute("popover");
            projectToggle.removeAttribute("popovertarget");
            setMobileProjects(false);
          } else {
            menu.removeAttribute("popover");
            menuButton.removeAttribute("popovertarget");
            menuButton.removeAttribute("aria-expanded");
            projectMenu.setAttribute("popover", "auto");
            projectToggle.setAttribute("popovertarget", projectMenu.id);
            projectToggle.setAttribute("aria-expanded", "false");
            projectMenu.inert = false;
          }
        }

        adaptMenu();
        nav.dataset.enhanced = "";
        projectNavigation.querySelector(".project-fallback").hidden = true;
        projectToggle.hidden = false;
        projectMenu.hidden = false;
        watchMedia(narrowHeader, adaptMenu);

        menu.addEventListener("toggle", async () => {
          if (!narrowHeader.matches) return;

          const isOpen = menu.matches(":popover-open");
          menuButton.setAttribute("aria-expanded", String(isOpen));
          if (isOpen) return;

          if (typeof menu.getAnimations === "function") await Promise.allSettled(menu.getAnimations().map((animation) => animation.finished));
          if (narrowHeader.matches && !menu.matches(":popover-open")) setMobileProjects(false);
        });

        projectToggle.addEventListener("click", () => {
          if (narrowHeader.matches) setMobileProjects(projectMenu.inert);
        });

        projectMenu.addEventListener("toggle", () => {
          if (!narrowHeader.matches) {
            projectToggle.setAttribute("aria-expanded", String(projectMenu.matches(":popover-open")));
          }
        });

        projectNavigation.addEventListener("focusout", ({ relatedTarget }) => {
          if (relatedTarget && !projectNavigation.contains(relatedTarget) && projectMenu.matches(":popover-open")) {
            projectMenu.hidePopover();
          }
        });

        menu.addEventListener("click", (event) => {
          if (!event.target.closest('a[href^="#"]')) return;
          if (projectMenu.matches(":popover-open")) projectMenu.hidePopover();
          if (menu.matches(":popover-open")) menu.hidePopover();
        });
      }

      if ("IntersectionObserver" in window) {
        const backToTop = document.querySelector(".back-to-top");
        const hero = document.querySelector(".hero");
        const footer = document.querySelector("footer");
        const trackTopLink = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (entry.target === hero) {
              backToTop.classList.toggle("is-visible", !entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
            } else {
              backToTop.classList.toggle("is-above-footer", entry.isIntersecting);
              backToTop.classList.toggle("at-end", entry.intersectionRatio >= .99);
              backToTop.style.setProperty("--footer-height", entry.boundingClientRect.height + "px");
            }
          }
        }, { threshold: [0, .99] });
        trackTopLink.observe(hero);
        trackTopLink.observe(footer);

        const reveal = new IntersectionObserver((entries, observer) => {
          for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;

            target.classList.add("is-in-view");
            observer.unobserve(target);
          }
        }, { rootMargin: "0px 0px 20px" });

        for (const target of document.querySelectorAll("[data-reveal]")) {
          reveal.observe(target);
        }

        const previews = document.querySelectorAll("#work [data-project-preview]");
        const preparing = new WeakSet();
        const previewStarts = new Map();
        const preview = new IntersectionObserver((entries) => {
          if (!fullMotion.matches || document.hidden) return;
          for (const { target, intersectionRatio } of entries) {
            const visible = intersectionRatio >= .65;
            target.classList.toggle("is-preview-visible", visible);
            if (!visible) {
              clearTimeout(previewStarts.get(target));
              previewStarts.delete(target);
              continue;
            }
            if (previewStarts.has(target) || preparing.has(target) || target.classList.contains("is-playing")) continue;

            previewStarts.set(target, setTimeout(async () => {
              previewStarts.delete(target);
              preparing.add(target);
              const frames = Array.from(target.querySelectorAll("img"), (frame) => {
                frame.loading = "eager";
                return typeof frame.decode === "function" ? frame.decode() : Promise.resolve();
              });
              const decoded = await Promise.allSettled(frames);
              preparing.delete(target);
              if (decoded.every((frame) => frame.status === "fulfilled")) target.classList.add("is-playing");
            }, 140));
          }
        }, { rootMargin: "-72px 0px 0px", threshold: .65 });

        function syncPreviews() {
          if (fullMotion.matches && !document.hidden) {
            previews.forEach((target) => preview.observe(target));
          } else {
            preview.disconnect();
            previewStarts.forEach((start) => clearTimeout(start));
            previewStarts.clear();
            previews.forEach((target) => target.classList.remove("is-preview-visible"));
          }
        }

        syncPreviews();
        watchMedia(fullMotion, syncPreviews);
        document.addEventListener("visibilitychange", syncPreviews);
      }

      // The price calculation and the enquiry keep separate fields and share one handoff.
      const brief = document.querySelector(".brief");
      const modeTabs = document.querySelector(".brief-tabs");
      const calculator = brief.querySelector("#calculator-panel");
      const contact = brief.querySelector("#contact-panel");
      const actions = brief.querySelector(".brief-actions");
      const message = brief.elements.text;
      const comment = brief.elements.comment;
      const commentBox = brief.querySelector(".order-comment");
      const briefError = document.querySelector("#brief-error");
      const projectKind = brief.elements.project;
      const customConfig = brief.querySelector(".custom-config");
      const tasks = customConfig.querySelector(".contact-tasks");
      const compactBrief = matchMedia("(max-width: 55rem)");
      tasks.open = !compactBrief.matches;
      watchMedia(compactBrief, () => { tasks.open = !compactBrief.matches; });
      const copyButton = brief.querySelector(".copy-brief");
      const example = document.querySelector("#app-example");
      const estimateSum = brief.querySelector("#estimate-sum");
      const breakdown = brief.querySelector(".cost-extras");
      const resetExtras = brief.querySelector(".reset-extras");

      const projectTypes = {
        "mini-app": {
          name: "Telegram Mini App", title: "Что будет в приложении?",
          options: ["Каталог", "Личный кабинет", "Онлайн-оплата", "Задания", "Мини-игра", "Интеграция с TON"],
          prompt: "Например, магазин в Telegram с каталогом и оплатой заказа.",
        },
        bot: {
          name: "Telegram-бот", title: "Что поручим боту?",
          options: ["Приём заявок", "Запись на услуги", "Ответы на вопросы", "Уведомления", "Приём оплаты", "Связь с CRM"],
          prompt: "Например, записывать клиентов на занятия и напоминать о визите за день.",
        },
        website: {
          name: "Сайт", title: "Что нужно на сайте?",
          options: ["Страница услуги", "Каталог", "Форма заявки", "Личный кабинет", "Онлайн-оплата", "Панель управления"],
          prompt: "Например, каталог мебели с фильтрами и заявкой на расчёт.",
        },
        other: {
          name: "Нужна помощь с выбором формата", title: "Какую задачу решаем?",
          options: ["Привлекать клиентов", "Продавать онлайн", "Автоматизировать работу", "Развивать сообщество"],
          prompt: "Расскажите, как сейчас работаете и что хотите изменить.",
        },
      };

      // Prices in USD. Only Mini Apps have a published rate card.
      const plans = {
        basic: { name: "Basic", price: 70, summary: "Каталог NFT и профиль", includes: [] },
        holders: { name: "Holders", price: 145, summary: "Кошелёк и доступ по NFT", includes: ["wallet", "ownership", "holder"] },
        community: { name: "Community", price: 190, summary: "Задания, рейтинг, приглашения и админ-панель", includes: ["tasks", "leaderboard", "referrals", "admin"] },
      };
      const groups = {
        app: "Приложение",
        community: "Сообщество",
        nft: "NFT и TON",
      };
      const features = [
        { id: "screen", group: "app", name: "Ещё один экран", hint: "Например, страница с правилами или новостями.", price: 15 },
        { id: "admin", group: "app", name: "Панель управления", hint: "Редактирование контента и заданий.", price: 50 },
        { id: "stars", group: "app", name: "Telegram Stars", hint: "Оплата одного товара и возврат средств.", price: 50 },
        { id: "tasks", group: "community", name: "Задания", hint: "До пяти заданий для участников сообщества.", price: 30 },
        { id: "referrals", group: "community", name: "Приглашения", hint: "Реферальные ссылки и одно правило награды.", price: 25 },
        { id: "leaderboard", group: "community", name: "Рейтинг", hint: "Таблица лидеров по одному показателю.", price: 15 },
        { id: "game", group: "community", name: "Мини-игра", hint: "Одна механика и подсчёт очков на сервере.", price: 80 },
        { id: "wallet", group: "nft", name: "TON Connect", hint: "Подключение и отключение кошелька.", price: 20 },
        { id: "ownership", group: "nft", name: "Проверка NFT", hint: "Проверка наличия NFT в кошельке.", price: 35, requires: ["wallet"] },
        { id: "holder", group: "nft", name: "Закрытый раздел", hint: "Доступ только для владельцев NFT.", price: 20, requires: ["ownership"] },
        { id: "stats", group: "nft", name: "Статистика коллекции", hint: "Минимальная цена, количество NFT и активность.", price: 20 },
        { id: "mint", group: "nft", name: "Выпуск NFT", hint: "Подключение готового проверенного смарт-контракта.", price: 90 },
      ];
      const byId = new Map(features.map((feature) => [feature.id, feature]));
      const requested = new Set();
      const customOptions = new Map();
      const usd = (amount) => "$" + amount;

      function calculate(plan, choices) {
        const active = new Set([...plan.includes, ...choices]);
        const requiredBy = new Map();
        for (const id of active) {
          for (const dependency of byId.get(id).requires ?? []) {
            requiredBy.set(dependency, id);
            active.add(dependency);
          }
        }
        const paid = features.filter(({ id }) => active.has(id) && !plan.includes.includes(id));
        const extra = paid.reduce((sum, feature) => sum + feature.price, 0);
        return { plan, active, requiredBy, paid, extra, total: plan.price + extra };
      }

      const planList = brief.querySelector(".plan-list");
      for (const [id, plan] of Object.entries(plans)) {
        const card = document.createElement("label");
        card.className = "plan";
        card.innerHTML = `
          <input type="radio" class="visually-hidden" name="plan" value="${id}" ${id === "basic" ? "checked" : ""}>
          <span class="plan-name">${plan.name}</span>
          <span class="plan-price">${usd(plan.price)}</span>
          <span class="plan-summary">${plan.summary}</span>
          <span class="plan-check" aria-hidden="true"><svg class="icon"><use href="#check"/></svg></span>`;
        planList.append(card);
      }

      const tabList = brief.querySelector(".feature-tabs");
      const panels = brief.querySelector(".feature-groups");
      const featureRows = new Map();
      function selectGroup(group) {
        for (const tab of tabList.children) {
          const selected = tab.dataset.group === group;
          tab.setAttribute("aria-selected", String(selected));
          tab.tabIndex = selected ? 0 : -1;
          document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
        }
      }

      for (const [group, name] of Object.entries(groups)) {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.id = "tab-" + group;
        tab.dataset.group = group;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-controls", "panel-" + group);
        tab.textContent = name;
        tab.addEventListener("click", () => selectGroup(group));
        tabList.append(tab);
        const panel = document.createElement("div");
        panel.id = "panel-" + group;
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", tab.id);
        for (const feature of features.filter((item) => item.group === group)) {
          const row = document.createElement("label");
          const { id } = feature;
          row.className = "feature-row";
          row.innerHTML = `
            <span class="feature-copy">
              <strong id="name-${id}">${feature.name}</strong>
              <span id="hint-${id}"></span>
            </span>
            <span class="feature-price" id="price-${id}"></span>
            <input type="checkbox" role="switch" name="addon" value="${id}"
              aria-labelledby="name-${id}" aria-describedby="hint-${id} price-${id}">`;
          panel.append(row);
          featureRows.set(id, row);
        }
        panels.append(panel);
      }
      selectGroup("app");
      function enableTabKeys(list) {
        list.addEventListener("keydown", (event) => {
          const tabs = [...list.children];
          const index = tabs.indexOf(event.target);
          const step = getComputedStyle(list).direction === "rtl" ? -1 : 1;
          const next = { Home: 0, End: tabs.length - 1, ArrowRight: index + step, ArrowLeft: index - step }[event.key];
          if (next === undefined || index < 0) return;
          event.preventDefault();
          const tab = tabs[(next + tabs.length) % tabs.length];
          tab.focus({ preventScroll: true });
          tab.click();
        });
      }
      enableTabKeys(tabList);
      enableTabKeys(modeTabs);

      // Keep explicit choices separate from prerequisites and package inclusions.
      function currentQuote() {
        return calculate(plans[brief.elements.plan.value], requested);
      }

      function renderQuote() {
        const quote = currentQuote();
        const { plan, active, requiredBy, paid, total, extra } = quote;
        for (const feature of features) {
          const { id, hint, price } = feature;
          const row = featureRows.get(id);
          const input = row.querySelector("input");
          input.checked = active.has(id);
          const included = plan.includes.includes(id);
          input.disabled = included || requiredBy.has(id);
          let description = hint;
          let cost = "+" + usd(price);
          if (included) {
            cost = "В пакете";
          } else if (requiredBy.has(id)) {
            description = "Нужно для функции «" + byId.get(requiredBy.get(id)).name + "».";
          } else if (!input.checked && feature.requires) {
            const next = calculate(plan, [...requested, id]);
            const missing = next.paid.filter((item) => !active.has(item.id) && item.id !== id);
            if (missing.length) {
              cost = "+" + usd(next.total - total);
              const fees = missing.map((item) => (item.id === "ownership" ? "проверку NFT" : item.name) + " (" + usd(item.price) + ")");
              description = hint + " Цена включает " + fees.join(" и ") + ".";
            }
          }
          row.querySelector(".feature-price").textContent = cost;
          row.querySelector("#hint-" + id).textContent = description;
        }

        for (const tab of tabList.children) {
          const count = paid.filter((item) => item.group === tab.dataset.group).length;
          tab.toggleAttribute("data-added", count > 0);
          tab.setAttribute("aria-label", groups[tab.dataset.group] + (count ? ", добавлено " + count : ""));
        }
        resetExtras.hidden = !paid.length;
        if (estimateSum.textContent !== usd(total)) {
          if (estimateSum.textContent && fullMotion.matches && typeof estimateSum.animate === "function") {
            if (typeof estimateSum.getAnimations === "function") estimateSum.getAnimations().forEach((animation) => animation.cancel());
            estimateSum.animate([{ opacity: .5, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], {
              duration: 220, easing: "ease-out",
            });
          }
          estimateSum.textContent = usd(total);
        }
        brief.querySelector("#dock-sum").textContent = usd(total);
        brief.querySelector("#plan-name").textContent = "Пакет " + plan.name;
        brief.querySelector("#plan-price").textContent = usd(plan.price);
        breakdown.hidden = !paid.length;
        if (!paid.length) breakdown.open = false;
        brief.querySelector("#extras-count").textContent = "Дополнения (" + paid.length + ")";
        brief.querySelector("#extras-sum").textContent = "+" + usd(extra);
        brief.querySelector("#extras-lines").replaceChildren(...paid.map((item) => {
          const line = document.createElement("div");
          line.className = "cost-line";
          const label = document.createElement("dt");
          const amount = document.createElement("dd");
          label.textContent = item.name;
          amount.textContent = usd(item.price);
          line.append(label, amount);
          return line;
        }));
      }

      function clearError() {
        briefError.hidden = true;
        message.removeAttribute("aria-invalid");
        message.setAttribute("aria-describedby", "message-hint");
      }

      function updateMessageRequirement() {
        const count = customOptions.get(projectKind.value)?.size ?? 0;
        customConfig.querySelector("#tasks-count").textContent = count ? "(" + count + ")" : "";
        message.required = !message.disabled && !count;
        brief.querySelector("#message-status").textContent = message.required ? "Обязательно" : "Необязательно";
        clearError();
      }

      function updateProject() {
        const kind = projectKind.value;
        const type = projectTypes[kind];
        message.placeholder = type.prompt;
        customConfig.querySelector("#custom-title").textContent = type.title;
        if (!customOptions.has(kind)) customOptions.set(kind, new Set());
        const selected = customOptions.get(kind);
        customConfig.querySelector(".scope-options").replaceChildren(...type.options.map((name) => {
          const label = document.createElement("label");
          const box = document.createElement("input");
          box.type = "checkbox";
          box.checked = selected.has(name);
          box.addEventListener("change", () => {
            if (box.checked) selected.add(name);
            else selected.delete(name);
            updateMessageRequirement();
          });
          label.append(box, name);
          return label;
        }));
        updateMessageRequirement();
      }

      function selectMode(panel) {
        const quoting = panel === calculator;
        for (const tab of modeTabs.children) {
          const active = tab.getAttribute("aria-controls") === panel.id;
          tab.setAttribute("aria-selected", String(active));
          tab.tabIndex = active ? 0 : -1;
        }
        calculator.hidden = !quoting;
        contact.hidden = quoting;
        message.disabled = quoting;
        comment.disabled = !quoting;
        const body = panel.querySelector(".order-body");
        if (actions.parentElement !== body) body.insertBefore(actions, body.querySelector(".direct-link"));
        actions.querySelector("button[type=submit] span").textContent = quoting ? "Заказать в Telegram" : "Написать в Telegram";
        clearCopyFeedback();
        updateMessageRequirement();
        if (quoting) renderQuote();
      }

      for (const tab of modeTabs.children) {
        tab.addEventListener("click", () => {
          if (tab.getAttribute("aria-selected") !== "true") selectMode(document.getElementById(tab.getAttribute("aria-controls")));
        });
      }

      brief.addEventListener("change", ({ target }) => {
        clearCopyFeedback();
        if (target.name === "project") updateProject();
        if (target.name === "addon") {
          if (target.checked) requested.add(target.value);
          else requested.delete(target.value);
        }
        if (target.name === "addon" || target.name === "plan") renderQuote();
      });

      resetExtras.addEventListener("click", () => {
        requested.clear();
        clearCopyFeedback();
        renderQuote();
        tabList.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
      });

      for (const link of document.querySelectorAll('a[href="#contact"]')) {
        link.addEventListener("click", (event) => {
          if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
          const kind = link.dataset.project;
          if (kind && kind !== "mini-app") {
            projectKind.value = kind;
            updateProject();
          }
          selectMode(kind === "mini-app" ? calculator : contact);
        });
      }

      function updateMessageCount(field) {
        const count = document.getElementById(field.id + "-count");
        count.textContent = `${field.value.length} / ${field.maxLength}`;
        count.toggleAttribute("data-limit", field.value.length >= field.maxLength);
        if (field === comment) {
          commentBox.querySelector("span").textContent = field.value.trim() ? "Комментарий к заказу" : "Добавить комментарий";
        }
      }

      function showBriefError() {
        briefError.hidden = false;
        message.setAttribute("aria-invalid", "true");
        message.setAttribute("aria-describedby", "message-hint brief-error");
        message.focus();
      }

      message.addEventListener("invalid", (event) => {
        event.preventDefault();
        showBriefError();
      });
      for (const field of [message, comment]) {
        field.addEventListener("input", () => {
          updateMessageCount(field);
          clearCopyFeedback();
          if (field === message && message.value.trim()) clearError();
        });
      }

      function buildDraft() {
        const quoting = !calculator.hidden;
        const task = (quoting ? comment : message).value.trim();
        if (!quoting && message.required && !task) {
          showBriefError();
          return "";
        }
        const kind = quoting ? "mini-app" : projectKind.value;
        const intro = quoting ? "Здравствуйте! Хочу заказать Mini App." : "Здравствуйте! Хочу обсудить проект.";
        const lines = [intro, ""];
        if (quoting) {
          const { plan, paid, total } = currentQuote();
          lines.push(`Пакет: ${plan.name} (${usd(plan.price)})`);
          const included = ["Каталог NFT", "профиль", ...plan.includes.map((id) => byId.get(id).name)];
          lines.push("В пакете: " + included.join(", "));
          if (paid.length) {
            lines.push("Дополнения:", ...paid.map((item) => `• ${item.name} — ${usd(item.price)}`));
          }
          lines.push(`Предварительная оценка: ${usd(total)} USD`);
        } else {
          lines.push("Формат: " + projectTypes[kind].name);
          const selected = customOptions.get(kind);
          if (selected.size) lines.push("Задачи: " + [...selected].join(", "));
          lines.push("Подскажите, пожалуйста, стоимость и сроки.");
        }
        if (task) lines.push("", task);
        return lines.join("\n");
      }

      // Keep the editable brief on this history entry when Telegram replaces the page.
      function rememberBrief() {
        const order = {
          kind: projectKind.value,
          plan: brief.elements.plan.value,
          group: tabList.querySelector('[aria-selected="true"]').dataset.group,
          addons: [...requested],
          options: [...customOptions].map(([kind, values]) => [kind, [...values]]),
          panel: calculator.hidden ? contact.id : calculator.id,
          message: message.value,
          comment: comment.value,
          commentOpen: commentBox.open,
          tasksOpen: tasks.open,
          details: breakdown.open,
          scope: brief.querySelector(".scope").open,
        };
        try {
          history.replaceState({ ...history.state, order }, "");
        } catch {
          // A restricted webview may disallow session history updates.
        }
      }

      function restoreBrief() {
        const order = history.state?.order;
        if (!order || !Object.prototype.hasOwnProperty.call(projectTypes, order.kind) || !Object.prototype.hasOwnProperty.call(plans, order.plan)) return;
        projectKind.value = order.kind;
        brief.elements.plan.value = order.plan;
        requested.clear();
        for (const id of (Array.isArray(order.addons) ? order.addons : [])) if (byId.has(id)) requested.add(id);
        for (const entry of (Array.isArray(order.options) ? order.options : [])) {
          if (Array.isArray(entry) && customOptions.has(entry[0]) && Array.isArray(entry[1])) customOptions.set(entry[0], new Set(entry[1]));
        }
        message.value = typeof order.message === "string" ? order.message : "";
        comment.value = order.comment ?? "";
        commentBox.open = !!order.commentOpen;
        tasks.open = order.tasksOpen ?? !compactBrief.matches;
        if (order.panel === contact.id) selectMode(contact);
        selectGroup(Object.prototype.hasOwnProperty.call(groups, order.group) ? order.group : "app");
        breakdown.open = order.details;
        brief.querySelector(".scope").open = order.scope;
      }

      brief.addEventListener("submit", (event) => {
        event.preventDefault();
        const draft = buildDraft();
        if (!draft) return;
        const telegram = new URL(brief.action);
        telegram.searchParams.set("text", draft);
        rememberBrief();
        window.location.assign(telegram.href);
      });

      const copyStatus = actions.querySelector("#brief-handoff");
      const handoffHint = copyStatus.textContent;
      let copyTimer;
      function clearCopyFeedback() {
        clearTimeout(copyTimer);
        copyButton.querySelector("use").setAttribute("href", "#copy");
        copyStatus.textContent = handoffHint;
      }
      copyButton.hidden = false;
      copyButton.addEventListener("click", async () => {
        const draft = buildDraft();
        if (!draft) return;
        try {
          await navigator.clipboard.writeText(draft);
          clearCopyFeedback();
          copyButton.querySelector("use").setAttribute("href", "#check");
          copyStatus.textContent = "Заявка скопирована";
          copyTimer = setTimeout(clearCopyFeedback, 2400);
        } catch {
          const dialog = document.querySelector("#manual-copy");
          const text = dialog.querySelector("textarea");
          text.value = draft;
          dialog.showModal();
          text.focus();
          text.select();
        }
      });

      for (const dialog of document.querySelectorAll(".order-dialog")) {
        dialog.querySelector(".close-dialog").addEventListener("click", () => dialog.close());
        dialog.addEventListener("click", (event) => {
          if (event.target !== dialog) return;
          const box = dialog.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right ||
              event.clientY < box.top || event.clientY > box.bottom) dialog.close();
        });
      }

      brief.querySelector(".example-link").addEventListener("click", () => {
        const { plan, active } = currentQuote();
        example.querySelector("#example-plan").textContent = "Ваша версия · " + plan.name;
        const included = ["Каталог NFT", "Профиль", ...features.filter((item) => active.has(item.id)).map((item) => item.name)];
        example.querySelector(".example-features").replaceChildren(...included.map((name) => {
          const item = document.createElement("li");
          item.textContent = name;
          return item;
        }));
        example.showModal();
      });
      for (const button of example.querySelectorAll(".sample-list button")) {
        button.addEventListener("click", () => {
          example.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
          button.setAttribute("aria-pressed", "true");
          example.querySelector(".sample-art").src = button.querySelector("img").src;
          example.querySelector("#sample-title").textContent = button.getAttribute("aria-label");
        });
      }

      restoreBrief();
      function syncBrief() {
        updateProject();
        selectMode(calculator.hidden ? contact : calculator);
        updateMessageCount(message);
        updateMessageCount(comment);
      }
      syncBrief();
      window.addEventListener("pageshow", (event) => {
        if (event.persisted) syncBrief();
      });

      // Hand over from the compact mobile total to the full order as it comes into view.
      if ("IntersectionObserver" in window) {
        const config = calculator.querySelector(".brief-config");
        const order = calculator.querySelector(".brief-order");
        let configVisible = false;
        let orderVisible = false;
        const syncDock = () => {
          brief.classList.toggle("dock-visible", configVisible && !orderVisible);
        };
        new IntersectionObserver(([entry]) => {
          configVisible = entry.isIntersecting;
          syncDock();
        }, { rootMargin: "0px 0px -160px" }).observe(config);
        new IntersectionObserver(([entry]) => {
          orderVisible = entry.isIntersecting;
          syncDock();
        }, { rootMargin: "0px 0px -64px" }).observe(order);
        new IntersectionObserver(([entry]) => {
          brief.classList.toggle("order-visible", entry.isIntersecting);
        }).observe(brief);
      }
    }
