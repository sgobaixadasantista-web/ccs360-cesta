# API operacional V1

RPCs autenticadas: cestas_autorizado(), cestas_consultar(p_re text default null), cestas_confirmar(p_beneficiario uuid,p_foto text,p_lat float8,p_lon float8,p_obs text default null).

Somente usuários ativos em cestas.operadores. Campanha deve estar ativa; consulta retorna beneficiários e situação de entrega. Enviar fotografia original (até 15 MiB) ao bucket privado cestas-evidencias, caminho USER_UUID/BENEFICIARIO_UUID/UUID.ext, sem upsert. Confirmar via RPC após upload e GPS. Banco registra horário, operador, evidência e auditoria em transação única. UNIQUE impede duplicidade por beneficiário.

Campanha ainda inativa e sem beneficiários. Provisionar operadores e definir elegibilidade antes de ativar. Validar policies legadas do Storage, MIME real e upload/registro em homologação antes de produção. Não incluir service_role na PWA.
