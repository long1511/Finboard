<template>
  <footer class="footer">
    <div class="container footer__inner">
      <p>
        FinBoard: a Nuxt 4 + Vue 3 portfolio project. Market data by
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
        >CoinGecko</a>.
      </p>
      <p class="muted">
        Not financial advice. Portfolio data never leaves your browser.
      </p>
    </div>
  </footer>
</template>

<style lang="scss" scoped>
.footer {
  margin-top: auto;
  border-top: 1px solid var(--border);
  background: var(--surface);
  font-size: 0.85rem;
}

.footer__inner {
  display: grid;
  gap: 4px;
  padding-block: 20px;

  @include up(md) {
    display: flex;
    justify-content: space-between;
  }

  a {
    color: var(--accent);
    font-weight: 600;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
