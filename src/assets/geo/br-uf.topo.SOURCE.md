# br-uf.topo.json

Limites das 27 unidades da federação, usados no Mapa de Distribuição (BEM-78).

- Fonte: IBGE, API de Malhas Territoriais v3 — país BR subdividido por UF, qualidade mínima,
  formato TopoJSON:
  `https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/json&intrarregiao=UF&qualidade=minima`
- Baixado em 2026-12-15.
- Alteração: cada geometria ganhou a propriedade `uf` (sigla), ao lado do `codarea` original.
- Licença: **a verificar** com o IBGE antes da publicação.

O arquivo é empacotado com a página (sem serviço externo de mapas nem chave de API).
