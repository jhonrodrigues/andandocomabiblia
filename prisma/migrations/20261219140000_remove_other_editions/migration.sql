-- O catálogo fica só com as edições da API.Bible. Versículos salvos não mudam: guardam o próprio texto e a sigla.
DELETE FROM "bible_editions" WHERE "code" NOT IN ('NVI', 'NVT', 'ARA');
