<script setup lang="ts">
import type { ApiResponse } from '#shared/types/api'
import type { CoinMarket, CoinOption } from '#shared/types/market'
import { quantityHeld, NOTE_MAX_LENGTH, type Transaction, type TransactionErrors, type TransactionType } from '#shared/utils/portfolio'
import { formatCurrency, formatPrice, formatQuantity, toDateInputValue } from '#shared/utils/format'

const props = defineProps<{
  /** Transaction being edited (edit mode) */
  editing?: Transaction | null
  /** Pre-selected coin, e.g. when opened from a coin page */
  initialCoin?: CoinOption | null
  initialType?: TransactionType
}>()
const emit = defineEmits<{ saved: [], cancel: [] }>()

const store = usePortfolioStore()
const today = toDateInputValue()

// Coin options: top 100 by market cap, loaded lazily on the client when the form opens
const { data: marketData, status: optionsStatus } = useLazyFetch<ApiResponse<CoinMarket[]>>('/api/markets', {
  key: 'coin-options',
  query: { perPage: 100 },
  server: false,
})

const options = computed<CoinOption[]>(() => {
  const list: CoinOption[] = (marketData.value?.data ?? []).map(c => ({ id: c.id, symbol: c.symbol, name: c.name, image: c.image, price: c.price }))
  const extras: CoinOption[] = []
  if (props.initialCoin) extras.push(props.initialCoin)
  if (props.editing) {
    const e = props.editing
    extras.push({ id: e.coinId, symbol: e.symbol, name: e.name, image: e.image, price: null })
  }
  for (const extra of extras) {
    if (!list.some(o => o.id === extra.id)) list.unshift(extra)
  }
  return list
})

const form = reactive({
  coinId: props.editing?.coinId ?? props.initialCoin?.id ?? '',
  type: (props.editing?.type ?? props.initialType ?? 'buy') as TransactionType,
  quantity: props.editing ? String(props.editing.quantity) : '',
  price: props.editing ? String(props.editing.price) : props.initialCoin?.price ? String(props.initialCoin.price) : '',
  fee: props.editing ? String(props.editing.fee) : '0',
  date: props.editing?.date ?? today,
  note: props.editing?.note ?? '',
})
const errors = ref<TransactionErrors>({})
const priceTouched = ref(!!props.editing)
const submitting = ref(false)

const selectedCoin = computed(() => options.value.find(o => o.id === form.coinId) ?? null)

// Prefill the market price for the chosen coin, unless the user typed their own
watch(selectedCoin, (coin) => {
  if (coin?.price && !priceTouched.value) form.price = String(coin.price)
})

const available = computed(() => {
  if (!form.coinId) return 0
  const others = store.transactions.filter(tx => tx.id !== props.editing?.id)
  return quantityHeld(others, form.coinId, form.date || today)
})

const quantity = computed(() => Number(form.quantity))
const price = computed(() => Number(form.price))
const fee = computed(() => Number(form.fee || 0))

const total = computed(() => {
  if (!(quantity.value > 0 && price.value > 0)) return null
  const gross = quantity.value * price.value
  return form.type === 'buy' ? gross + fee.value : gross - fee.value
})

function useMarketPrice() {
  if (selectedCoin.value?.price) {
    form.price = String(selectedCoin.value.price)
    priceTouched.value = false
  }
}

function useMax() {
  form.quantity = String(Number(available.value.toFixed(8)))
}

function submit() {
  const coin = selectedCoin.value
  if (!coin) {
    errors.value = { coinId: 'Choose a coin' }
    return
  }
  submitting.value = true
  const input = {
    coinId: coin.id,
    symbol: coin.symbol,
    name: coin.name,
    image: coin.image,
    type: form.type,
    quantity: quantity.value,
    price: price.value,
    fee: fee.value,
    date: form.date,
    note: form.note.trim() || undefined,
  }
  const result = props.editing ? store.update(props.editing.id, input) : store.add(input)
  submitting.value = false
  if (result.ok) {
    errors.value = {}
    emit('saved')
  }
  else {
    errors.value = result.errors
  }
}

const typeOptions = [
  { value: 'buy', label: 'Buy' },
  { value: 'sell', label: 'Sell' },
] as const
</script>

<template>
  <form
    class="form"
    novalidate
    @submit.prevent="submit"
  >
    <SegmentedControl
      v-model="form.type"
      :options="typeOptions"
      label="Transaction type"
      class="form__type"
    />

    <div class="field">
      <label
        class="field__label"
        for="tx-coin"
      >Coin</label>
      <div class="coin-select">
        <CoinAvatar
          v-if="selectedCoin"
          :src="selectedCoin.image"
          :name="selectedCoin.name"
          :size="22"
          class="coin-select__avatar"
        />
        <select
          id="tx-coin"
          v-model="form.coinId"
          class="input"
          :class="{ 'has-avatar': selectedCoin }"
          :aria-invalid="!!errors.coinId"
          :disabled="!!editing"
        >
          <option
            value=""
            disabled
          >
            {{ optionsStatus === 'pending' && options.length === 0 ? 'Loading coins…' : 'Select a coin' }}
          </option>
          <option
            v-for="option in options"
            :key="option.id"
            :value="option.id"
          >
            {{ option.name }} ({{ option.symbol.toUpperCase() }})
          </option>
        </select>
      </div>
      <p
        v-if="errors.coinId"
        class="field__error"
      >
        {{ errors.coinId }}
      </p>
    </div>

    <div class="form__row">
      <div class="field">
        <label
          class="field__label"
          for="tx-qty"
        >Quantity</label>
        <div class="input-addon">
          <input
            id="tx-qty"
            v-model="form.quantity"
            class="input"
            type="number"
            inputmode="decimal"
            min="0"
            step="any"
            placeholder="0.00"
            :aria-invalid="!!errors.quantity"
            :aria-describedby="form.type === 'sell' ? 'tx-qty-hint' : undefined"
          >
          <button
            v-if="form.type === 'sell' && available > 0"
            type="button"
            class="input-addon__btn"
            @click="useMax"
          >
            Max
          </button>
        </div>
        <p
          v-if="form.type === 'sell' && form.coinId"
          id="tx-qty-hint"
          class="field__hint"
        >
          Available: {{ formatQuantity(available) }} {{ selectedCoin?.symbol.toUpperCase() }}
        </p>
        <p
          v-if="errors.quantity"
          class="field__error"
        >
          {{ errors.quantity }}
        </p>
      </div>

      <div class="field">
        <label
          class="field__label"
          for="tx-price"
        >Price per coin (USD)</label>
        <input
          id="tx-price"
          v-model="form.price"
          class="input"
          type="number"
          inputmode="decimal"
          min="0"
          step="any"
          placeholder="0.00"
          :aria-invalid="!!errors.price"
          @input="priceTouched = true"
        >
        <button
          v-if="selectedCoin?.price && Number(form.price) !== selectedCoin.price"
          type="button"
          class="link-btn"
          @click="useMarketPrice"
        >
          Use market price {{ formatPrice(selectedCoin.price) }}
        </button>
        <p
          v-if="errors.price"
          class="field__error"
        >
          {{ errors.price }}
        </p>
      </div>
    </div>

    <div class="form__row">
      <div class="field">
        <label
          class="field__label"
          for="tx-fee"
        >Fee (USD)</label>
        <input
          id="tx-fee"
          v-model="form.fee"
          class="input"
          type="number"
          inputmode="decimal"
          min="0"
          step="any"
          :aria-invalid="!!errors.fee"
        >
        <p
          v-if="errors.fee"
          class="field__error"
        >
          {{ errors.fee }}
        </p>
      </div>

      <div class="field">
        <label
          class="field__label"
          for="tx-date"
        >Date</label>
        <input
          id="tx-date"
          v-model="form.date"
          class="input"
          type="date"
          :max="today"
          :aria-invalid="!!errors.date"
        >
        <p
          v-if="errors.date"
          class="field__error"
        >
          {{ errors.date }}
        </p>
      </div>
    </div>

    <div class="field">
      <label
        class="field__label"
        for="tx-note"
      >Note <span class="optional">(optional)</span></label>
      <input
        id="tx-note"
        v-model="form.note"
        class="input"
        type="text"
        :maxlength="NOTE_MAX_LENGTH"
        placeholder="e.g. Monthly DCA"
        :aria-invalid="!!errors.note"
      >
      <p
        v-if="errors.note"
        class="field__error"
      >
        {{ errors.note }}
      </p>
    </div>

    <div class="form__total">
      <span>{{ form.type === 'buy' ? 'Total spent' : 'Total received' }}</span>
      <strong class="num">{{ total == null ? '—' : formatCurrency(total) }}</strong>
    </div>

    <div class="form__actions">
      <BaseButton
        variant="ghost"
        @click="emit('cancel')"
      >
        Cancel
      </BaseButton>
      <BaseButton
        type="submit"
        variant="primary"
        :loading="submitting"
      >
        {{ editing ? 'Save changes' : form.type === 'buy' ? 'Add buy' : 'Add sell' }}
      </BaseButton>
    </div>
  </form>
</template>

<style lang="scss" scoped>
.form {
  display: grid;
  gap: 16px;
}

.form__type {
  justify-self: start;
}

.form__row {
  display: grid;
  gap: 16px;

  @include up(sm) {
    grid-template-columns: 1fr 1fr;
  }
}

.coin-select {
  position: relative;

  select.has-avatar {
    padding-left: 40px;
  }
}

.coin-select__avatar {
  position: absolute;
  top: 50%;
  left: 12px;
  transform: translateY(-50%);
  pointer-events: none;
}

.input-addon {
  position: relative;

  .input {
    padding-right: 56px;
  }
}

.input-addon__btn {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  padding: 4px 8px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 0.78rem;
  font-weight: 700;
}

.link-btn {
  justify-self: start;
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent);
  font-size: 0.8rem;
  font-weight: 600;

  &:hover {
    text-decoration: underline;
  }
}

.optional {
  font-weight: 400;
  color: var(--text-3);
}

.form__total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--surface-2);
  color: var(--text-2);

  strong {
    color: var(--text);
    font-size: 1.1rem;
  }
}

.form__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

// Hide number input spinners
input[type='number'] {
  -moz-appearance: textfield;
  appearance: textfield;

  &::-webkit-outer-spin-button,
  &::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
}
</style>
