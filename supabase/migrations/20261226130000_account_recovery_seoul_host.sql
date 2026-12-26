-- The database moved from the Mumbai project to the Seoul project. ID recovery
-- posts to the project's own Auth host, which earlier migrations hardcode, so
-- point it at Seoul. Do not apply this to the Mumbai project while it is live.
do $$
declare
  definition text := pg_get_functiondef('public.request_account_id_email(text, text)'::regprocedure);
begin
  execute replace(definition, 'ccblynvwidadvhtbexfd', 'jzygahdcovoywxnpmelk');

  if pg_get_functiondef('public.request_account_id_email(text, text)'::regprocedure)
    not like '%https://jzygahdcovoywxnpmelk.supabase.co/auth/v1/otp%'
  then
    raise exception 'request_account_id_email does not post to the Seoul project';
  end if;
end;
$$;
