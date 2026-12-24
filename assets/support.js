(() => {
    const preview = document.querySelector('#amount-preview');
    const input = preview.querySelector('input');
    const output = preview.querySelector('output');
    const tiers = Array.from(document.querySelectorAll('tr[data-minor]')).reverse();

    function showTier() {
        const amount = input.value.trim().match(/^(\d{1,8})(?:\.(\d{1,2}))?$/);
        const minor = amount ? Number(amount[1]) * 100 + Number((amount[2] || '').padEnd(2, '0')) : 0;
        input.setAttribute('aria-invalid', String(minor === 0));
        if (minor === 0) {
            output.textContent = preview.dataset.invalid;
            return;
        }
        const tier = tiers.find(row => minor >= Number(row.dataset.minor));
        output.textContent = tier ? `${preview.dataset.match} · ${tier.cells[0].textContent}` : preview.dataset.under;
    }

    preview.querySelector('button').addEventListener('click', showTier);
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) showTier();
    });
    preview.hidden = false;
})();
