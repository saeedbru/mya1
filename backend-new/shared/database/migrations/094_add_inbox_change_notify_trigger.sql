-- Migration: Notify realtime subscribers about inbox changes
-- Description: Trigger on inbox that emits pg_notify('inbox_changes') on every
-- insert/update/delete so the messaging socket server can push an
-- 'inbox-notification' event to the recipient. Additive and
-- backward-compatible: no columns changed, existing writes unaffected.

CREATE OR REPLACE FUNCTION notify_inbox_change()
RETURNS TRIGGER AS $$
DECLARE
  payload jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    payload := jsonb_build_object(
      'operation', TG_OP,
      'id', OLD.id,
      'userId', OLD.to_user_id,
      'type', OLD.type
    );
  ELSE
    payload := jsonb_build_object(
      'operation', TG_OP,
      'id', NEW.id,
      'userId', NEW.to_user_id,
      'type', NEW.type
    );
  END IF;

  PERFORM pg_notify('inbox_changes', payload::text);

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_notify_inbox_change ON inbox;

CREATE TRIGGER trigger_notify_inbox_change
  AFTER INSERT OR UPDATE OR DELETE ON inbox
  FOR EACH ROW
  EXECUTE FUNCTION notify_inbox_change();
