-- (선택) 통계 전용 Supabase 에서 실행. 이미 쌓인 AI 유입 이름을 새 표기로 통일합니다.
-- 방문 기록의 유입 이름 글자만 바꾸며 방문 수·방문자 수는 변하지 않습니다.
begin;

update public.site_visits set source_name = 'ChatGPT'
where source_name in ('chatgpt.com', 'chat.openai.com', 'chatgpt');
update public.site_visits set source_name = 'Perplexity'
where source_name in ('perplexity.ai', 'perplexity');
update public.site_visits set source_name = 'Claude'
where source_name in ('claude.ai');
update public.site_visits set source_name = 'Gemini'
where source_name in ('gemini.google.com');

commit;
