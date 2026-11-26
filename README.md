# Video Craft

Framework local de produção audiovisual multiagente em Python 3.12.

## Estrutura
- Production/orchestrator: pipeline, agentes, contratos e monitor.
- Production/skills: especializações.
- Production/engines: integrações com motores.
- Production/templates: configurações e contratos.
- Production/tests: testes automatizados.

Motores externos, ferramentas instaladas e dados de episódios ficam fora do Git. Instalações locais: Huashu-Motion 0.6.1, Stickman Video Director (snapshot da branch main; revisão exata ainda não registrada), Codex CLI 0.172.0, FFmpeg e Piper. Consulte Production/README.md.

## Testes
No PowerShell, a partir da raiz:
```powershell
cd Production
python -m unittest discover -s tests -v
```

Estado: MVP experimental; pipeline audiovisual ponta a ponta ainda não validado.