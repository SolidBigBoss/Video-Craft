# Prova do despertador

Protótipo local de animação limitada com voz em off, efeitos, legendas e uma comparação com ou sem plateia sintética. O vídeo e os insumos de runtime ficam fora do Git.

A revisão mais recente é a [v3](v3/). Para reproduzir, prepare a estrutura local do Studio com os checkouts Video Craft e Video Craft Art no mesmo diretório, os sprites P01, P04, P05, P06 e P15 do pacote 012 no worktree de Arte e os runtimes locais de FFmpeg, Sharp e Piper indicados em build-v3.mjs. Execute o build com o caminho absoluto desse diretório Studio e um diretório de saída novo.

O adaptador [keyframe-editorial](../../engines/adapters/keyframe-editorial.mjs) também prepara uma entrada do pipeline a partir do manifesto da prova, dos PNGs e das faixas WAV. Use v3/keyframes.json para a demonstração com quadros mantidos.
