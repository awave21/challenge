-- Добавляем колонку cost_usd в таблицу analyzed_messages
ALTER TABLE analyzed_messages ADD COLUMN IF NOT EXISTS cost_usd NUMERIC(10,6) DEFAULT 0.0;

-- Добавляем комментарий к колонке
COMMENT ON COLUMN analyzed_messages.cost_usd IS 'Стоимость анализа сообщения в USD';