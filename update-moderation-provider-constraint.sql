-- Обновление constraint для поддержки только ProxyAPI провайдера
-- Это часть миграции на единый ProxyAPI OpenRouter

BEGIN;

-- Удаляем старый constraint
ALTER TABLE moderation_api_tokens DROP CONSTRAINT IF EXISTS moderation_api_tokens_provider_check;

-- Добавляем новый constraint только для proxyapi
ALTER TABLE moderation_api_tokens ADD CONSTRAINT moderation_api_tokens_provider_check 
CHECK (provider = 'proxyapi');

-- Также обновим constraint для moderation_prompts если он существует
ALTER TABLE moderation_prompts DROP CONSTRAINT IF EXISTS moderation_prompts_provider_check;
ALTER TABLE moderation_prompts ADD CONSTRAINT moderation_prompts_provider_check 
CHECK (provider = 'proxyapi');

COMMIT;

-- Проверяем результат
SELECT conname, pg_get_constraintdef(oid) as definition 
FROM pg_constraint 
WHERE conname LIKE '%provider_check%';