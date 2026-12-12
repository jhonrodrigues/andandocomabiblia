-- Sessões emitidas antes da exclusividade InPeace não identificam o método de login.
DELETE FROM "sessions" WHERE "surface" = 'MEMBER';
