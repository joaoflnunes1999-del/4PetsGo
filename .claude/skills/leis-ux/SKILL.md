---
name: leis-ux
description: 20 leis de UX para desenhar e rever ecrãs. Usa sempre que criares, mudares ou avaliares interface, navegação, formulários, onboarding ou paywall.
---

# 20 leis de UX

## Regras de uso

- **Antes de desenhar um ecrã**, escolhe as 2 ou 3 leis que mais importam para ele e diz ao fundador quais são e porquê. Não tentes meter as 20 em todo o lado.
- **Se duas leis chocarem**, ganha a que ajudar a pessoa a acabar a tarefa com menos esforço.
- **Ao rever um ecrã**, para cada problema diz: a lei, onde está (ficheiro, componente, testID ou zona do ecrã) e a correção concreta.
- **Nunca uses estas leis para criar dark patterns**: nada de urgência falsa, progresso falso ou opções pagas já selecionadas.
- **Respeita o design system do projeto**: tokens e `themedStyles` de `src/theme`, componentes de `src/components/ui`, cantos concêntricos, as 10 regras de movimento, a paleta (nenhum verde fora dela), dia e noite (ver `CLAUDE.md`).

## As leis

### 1. Efeito estética-usabilidade
**O que significa:** as pessoas acham mais fácil de usar o que é bonito.
**Como se aplica:** cuida do aspeto, mas não o uses para esconder problemas de uso. Um ecrã bonito com um botão mal colocado continua a falhar.

### 2. Lei da proximidade
**O que significa:** o que está perto parece relacionado.
**Como se aplica:** menos espaço dentro de um grupo, mais espaço entre grupos. A etiqueta fica colada ao seu campo, longe do campo seguinte.

### 3. Efeito Von Restorff
**O que significa:** o elemento diferente é o que se nota e se recorda.
**Como se aplica:** destaca uma só ação principal por ecrã. Dois botões destacados anulam-se.

### 4. Efeito Zeigarnik
**O que significa:** lembramo-nos melhor do que ficou por acabar.
**Como se aplica:** mostra o progresso e deixa retomar a tarefa (rascunhos guardados, « continuar onde parou »).

### 5. Lei de Tesler
**O que significa:** há complexidade que não desaparece, só muda de lado.
**Como se aplica:** põe a app a tratar dela em vez do utilizador: valores automáticos, deteção (país, moeda, indicativo), preenchimento.

### 6. Lei de Prägnanz
**O que significa:** o cérebro lê as formas da maneira mais simples possível.
**Como se aplica:** usa formas e layouts simples e claros; evita composições que obriguem a decifrar.

### 7. Efeito de serial position
**O que significa:** lembramo-nos melhor do primeiro e do último item.
**Como se aplica:** em listas e menus, põe o mais importante no início e no fim.

### 8. Progressive disclosure
**O que significa:** mostrar tudo de uma vez assusta e distrai.
**Como se aplica:** mostra só o necessário agora e deixa o avançado a um toque de distância.

### 9. Lei da região comum
**O que significa:** elementos dentro da mesma área parecem um grupo.
**Como se aplica:** usa cartões ou fundos só quando o espaço não chega para agrupar; cartões a mais viram ruído.

### 10. Goal gradient effect
**O que significa:** quanto mais perto do fim, mais motivação.
**Como se aplica:** mostra quanto falta, sem falsificar o progresso.

### 11. Lei da semelhança
**O que significa:** o que parece igual parece fazer o mesmo.
**Como se aplica:** mesmo estilo para a mesma função, estilos diferentes para funções diferentes.

### 12. Reconhecimento em vez de memória
**O que significa:** reconhecer custa menos do que lembrar.
**Como se aplica:** mostra opções, recentes e exemplos em vez de obrigar a pessoa a lembrar-se.

### 13. Princípio de Pareto
**O que significa:** poucas funcionalidades costumam concentrar a maior parte do uso.
**Como se aplica:** descobre quais são e dá-lhes prioridade (lugar, tamanho, número de toques).

### 14. Navalha de Occam
**O que significa:** entre duas soluções que resolvem o mesmo, a mais simples é a melhor.
**Como se aplica:** escolhe a mais simples e tira o que não faz falta.

### 15. Lei de Parkinson
**O que significa:** uma tarefa estica até ocupar o tempo que lhe dás.
**Como se aplica:** encurta os fluxos e preenche o que já sabes.

### 16. Conexão uniforme
**O que significa:** elementos ligados por uma linha, cor ou forma parecem mais relacionados.
**Como se aplica:** usa isto em passos e sequências (barra de etapas, linha do tempo de uma missão).

### 17. Paradoxo do utilizador ativo
**O que significa:** ninguém lê o manual, as pessoas começam logo a usar.
**Como se aplica:** ensina no momento, dentro da ação, em vez de com um tutorial longo.

### 18. Carga cognitiva
**O que significa:** cada opção, texto e decisão gasta atenção.
**Como se aplica:** reduz escolhas e divide tarefas grandes.

### 19. Efeito do padrão
**O que significa:** a maioria fica com a opção que já vem escolhida.
**Como se aplica:** escolhe a que é melhor para o utilizador, nunca a que o engana.

### 20. Peak-end rule
**O que significa:** recordamos o melhor (ou pior) momento e o fim.
**Como se aplica:** cuida do momento principal e do ecrã final de cada fluxo.
