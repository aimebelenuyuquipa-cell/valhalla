window.addEventListener("DOMContentLoaded", () => {
    const searchForm = document.querySelector(".event-search");
    const searchInput = document.getElementById("event-search-input");
    const eventCards = Array.from(document.querySelectorAll("[data-event-card]"));
    const emptyState = document.getElementById("event-empty-state");

    if (searchForm && searchInput && emptyState) {
        const normalize = (value) => value
            .toLocaleLowerCase("es")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        const filterEvents = () => {
            const query = normalize(searchInput.value.trim());
            let visibleCount = 0;

            eventCards.forEach((card) => {
                const matches = normalize(card.textContent).includes(query);
                card.hidden = !matches;
                visibleCount += matches ? 1 : 0;
            });

            emptyState.hidden = visibleCount > 0;
        };

        searchInput.addEventListener("input", filterEvents);
        searchForm.addEventListener("submit", (event) => event.preventDefault());
    }

    document.querySelectorAll(".comments-toggle").forEach((toggle) => {
        toggle.addEventListener("click", () => {
            const isExpanded = toggle.getAttribute("aria-expanded") === "true";
            const comments = document.getElementById(toggle.getAttribute("aria-controls"));

            if (!comments) {
                return;
            }

            toggle.setAttribute("aria-expanded", String(!isExpanded));
            comments.hidden = isExpanded;
        });
    });
});
