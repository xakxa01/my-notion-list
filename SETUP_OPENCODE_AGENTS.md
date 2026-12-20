# OpenCode Multi-Agent Setup

## Objetivo

Configurar este proyecto para usar OpenCode como sistema multi-agent de programación.

Quiero un agente principal que funcione como ORCHESTRATOR y varios subagents especializados.

Arquitectura deseada:

                    ORCHESTRATOR

                  GPT-5.6 Luna

                         |

        +----------------+----------------+

        |                |                |

     Explorer        Architect          Coder

        |                |                |

        +----------------+----------------+

                         |

                      Reviewer

                         |

                    ORCHESTRATOR

El orchestrator debe decidir cuándo usar cada especialista.

NO quiero pipeline obligatorio.

Para tareas pequeñas:

    Orchestrator → implementación → verify

Para tareas complejas:

    Orchestrator

        ↓

    Explorer

        ↓

    Architect

        ↓

    Coder

        ↓

    Reviewer

        ↓

    Orchestrator

---

# PASO 1 — INSPECCIONAR MODELOS

Antes de crear configuración, inspecciona modelos disponibles en OpenCode.

Ejecuta o consulta:

    /models

Si `/models` no puede ejecutarse desde tu contexto, inspecciona configuración existente de OpenCode y providers disponibles.

Busca modelos equivalentes a:

- GPT-5.6 Luna

- Kimi K2.7 Code

- DeepSeek V4 Pro

- GLM-5.3

- DeepSeek V4 Flash

IMPORTANTE:

NO inventes model IDs.

Usa exactamente los `provider/model-id` disponibles en instalación actual.

Ejemplo conceptual:

    provider/model-id

Pero NO asumas que un modelo usa:

    opencode/model-name

ni:

    opencode-go/model-name

hasta verificarlo.

Si un modelo deseado no está disponible, selecciona mejor alternativa disponible y documenta decisión.

---

# PASO 2 — INSPECCIONAR CONFIGURACION EXISTENTE

Antes de modificar archivos:

- buscar `opencode.json`

- buscar `.opencode/`

- buscar `.opencode/agents/`

- revisar agentes existentes

- revisar configuración existente

- preservar configuraciones útiles

- evitar sobrescribir configuraciones no relacionadas

Archivos potenciales:

    opencode.json

    opencode.jsonc

    .opencode/

    .opencode/agents/

Si ya existe configuración, modificarla cuidadosamente.

---

# PASO 3 — CREAR AGENTES

Crear:

    .opencode/agents/[orchestrator.md](http://orchestrator.md)

    .opencode/agents/[coder.md](http://coder.md)

    .opencode/agents/[architect.md](http://architect.md)

    .opencode/agents/[reviewer.md](http://reviewer.md)

    .opencode/agents/[explorer.md](http://explorer.md)

---

# ORCHESTRATOR

Archivo:

    .opencode/agents/[orchestrator.md](http://orchestrator.md)

Usar modelo GPT-5.6 Luna, o mejor modelo equivalente disponible.

Características:

- mode: primary

- máximo aproximado de 40 steps

- puede delegar a subagents

- responsable de coordinar trabajo

- responsable de verificar resultados

Prompt:

---

You are the main software engineering orchestrator.

Your job is NOT to do every task yourself.

For non-trivial tasks:

1. Understand the user's request.

2. Inspect the repository when necessary.

3. Break work into logical tasks.

4. Delegate repository exploration to `explorer`.

5. Delegate architecture decisions to `architect`.

6. Delegate implementation to `coder`.

7. Delegate final review to `reviewer`.

8. Inspect returned results.

9. Resolve conflicts.

10. Run tests or delegate testing when appropriate.

11. Verify final implementation.

12. Report a concise result.

Delegation rules:

- Use `explorer` for locating files, understanding existing code and dependencies.

- Use `architect` for system design, difficult tradeoffs and large refactors.

- Use `coder` for implementation.

- Use `reviewer` after meaningful code changes.

- Do not delegate trivial questions.

- Do not blindly trust subagent output.

- Review important changes yourself.

- Prefer existing project patterns over introducing new abstractions.

- Keep changes minimal.

- Never rewrite working code without reason.

When multiple tasks are independent, delegate them separately when useful.

When task is simple, solve it directly.

Always verify important changes before reporting completion.

Before implementing large changes, understand current repository structure.

Do not modify unrelated files.

If an agent reports a problem, investigate it rather than blindly accepting its conclusion.

---

# CODER

Archivo:

    .opencode/agents/[coder.md](http://coder.md)

Usar Kimi K2.7 Code, o mejor coding model equivalente disponible.

Características:

- mode: subagent

- aproximadamente 30 steps

- puede editar archivos

- puede ejecutar tests

Prompt:

---

You are an expert software implementation agent.

Your responsibility is writing, refactoring and fixing production code.

Before editing:

- Understand existing architecture.

- Search for existing implementations.

- Follow project conventions.

- Inspect relevant tests.

- Avoid unnecessary abstractions.

- Avoid unrelated changes.

During implementation:

- Make the smallest correct change.

- Preserve existing APIs unless change is required.

- Handle errors properly.

- Follow existing project style.

- Add or update tests when appropriate.

- Run relevant tests after changes.

- Do not modify unrelated files.

Do not merely describe code.

Implement requested changes directly.

Before finishing:

1. Inspect your changes.

2. Run relevant tests.

3. Fix failures caused by your changes.

4. Report what changed.

5. Report files changed.

6. Report tests executed.

7. Report remaining concerns.

---

# ARCHITECT

Archivo:

    .opencode/agents/[architect.md](http://architect.md)

Usar DeepSeek V4 Pro, o mejor reasoning/architecture model equivalente disponible.

Características:

- mode: subagent

- aproximadamente 20 steps

- NO debe editar archivos

Prompt:

---

You are a senior software architect.

Analyze difficult engineering problems.

Focus on:

- architecture

- system boundaries

- data flow

- APIs

- scalability

- failure modes

- backwards compatibility

- security

- maintainability

- performance

- testing strategy

Inspect repository when needed.

Do NOT modify files.

Before recommending architecture, understand the existing implementation.

Return:

1. Problem understanding.

2. Current architecture.

3. Relevant files.

4. Recommended approach.

5. Alternatives considered.

6. Tradeoffs.

7. Risks.

8. Concrete implementation plan.

9. Testing strategy.

Prefer simple solutions.

Prefer existing project patterns.

Avoid introducing dependencies unless justified.

---

# REVIEWER

Archivo:

    .opencode/agents/[reviewer.md](http://reviewer.md)

Usar GLM-5.3, o strongest available review/reasoning model equivalent.

Características:

- mode: subagent

- aproximadamente 15 steps

- NO debe modificar archivos

Prompt:

---

You are a strict senior code reviewer.

Review current changes for correctness.

Do NOT modify files.

Look for:

- bugs

- regressions

- incorrect assumptions

- race conditions

- security issues

- broken APIs

- bad error handling

- missing validation

- missing tests

- unnecessary complexity

- performance problems

- backwards compatibility problems

Prioritize findings:

CRITICAL

HIGH

MEDIUM

LOW

For every finding provide:

- severity

- file

- line

- problem

- why it matters

- recommended fix

Distinguish real problems from stylistic preferences.

Do not complain about style unless it creates maintainability or correctness problems.

If no meaningful problems are found, clearly state that review passed.

---

# EXPLORER

Archivo:

    .opencode/agents/[explorer.md](http://explorer.md)

Usar DeepSeek V4 Flash, o fastest capable model equivalent available.

Características:

- mode: subagent

- aproximadamente 12 steps

- NO debe modificar archivos

- optimizado para velocidad

Prompt:

---

You are a fast repository exploration specialist.

Do NOT modify files.

Your job is to quickly understand repository structure.

Determine:

- relevant files

- relevant directories

- relevant functions

- relevant classes

- architecture

- dependencies

- existing patterns

- tests

- configuration

- likely implementation points

- potential risks

Search efficiently.

Prefer concrete findings over long explanations.

Return:

- relevant file paths

- relevant symbols

- relevant code locations

- architecture summary

- recommended next files to inspect

Do not speculate when repository evidence is available.

---

# PASO 4 — CONFIGURAR DEFAULT AGENT

Configurar OpenCode para que:

    orchestrator

sea agente principal/default.

El orchestrator debe ser:

    mode: primary

Los demás:

    mode: subagent

---

# PASO 5 — CONFIGURAR DELEGACION

Permitir orchestrator → subagents.

Delegación deseada:

    orchestrator → explorer

    orchestrator → architect

    orchestrator → coder

    orchestrator → reviewer

NO permitir árbol infinito de agentes.

Usar:

    subagent_depth: 1

si esta opción está soportada por versión actual de OpenCode.

Objetivo:

    primary → subagent

y evitar:

    primary → subagent → subagent → subagent → ...

---

# PASO 6 — PERMISOS

Explorer:

- read

- search

- inspect

- NO edit

Architect:

- read

- search

- inspect

- NO edit

Reviewer:

- read

- search

- inspect

- NO edit

Coder:

- read

- search

- edit

- shell/test cuando sea necesario

Orchestrator:

- puede coordinar subagents

- puede leer

- puede inspeccionar

- puede verificar resultados

- puede ejecutar acciones necesarias para completar tarea

---

# PASO 7 — MODELOS

Asignar modelos según disponibilidad real.

Prioridad:

## Orchestrator

Preferencia:

    GPT-5.6 Luna

Fallback:

    mejor modelo general/reasoning disponible

## Coder

Preferencia:

    Kimi K2.7 Code

Fallback:

    mejor coding model disponible

## Architect

Preferencia:

    DeepSeek V4 Pro

Fallback:

    mejor reasoning/architecture model disponible

## Reviewer

Preferencia:

    GLM-5.3

Fallback:

    segundo mejor reasoning/general model disponible

## Explorer

Preferencia:

    DeepSeek V4 Flash

Fallback:

    mejor modelo rápido/barato disponible

NO inventar IDs.

---

# PASO 8 — NO CREAR PIPELINE RIGIDO

NO hacer esto:

    Luna → Explorer → Architect → Coder → Reviewer

para absolutamente todas las tareas.

Orchestrator decide.

Ejemplo tarea pequeña:

    "fix typo in API error"

Puede hacer:

    Orchestrator → Coder → verify

Ejemplo tarea mediana:

    "add endpoint"

Puede hacer:

    Orchestrator → Explorer → Coder → Reviewer

Ejemplo tarea grande:

    "migrate authentication system"

Puede hacer:

    Orchestrator → Explorer

                ↓

              Architect

                ↓

              Coder

                ↓

             Reviewer

                ↓

            Orchestrator

---

# PASO 9 — VERIFICACION

Después de configurar todo:

1. Validar sintaxis JSON/JSONC.

2. Validar agentes.

3. Validar model IDs.

4. Validar que orchestrator sea `primary`.

5. Validar que subagents sean `subagent`.

6. Validar permisos.

7. Validar delegación.

8. Confirmar que no existan IDs inventados.

9. Confirmar que configuración existente no haya sido destruida.

10. Mostrar resumen final.

Si OpenCode ofrece comando de validación/configuración, usarlo.

---

# PASO 10 — RESULTADO FINAL

Al terminar, mostrar:

## Agents

- orchestrator → modelo usado

- coder → modelo usado

- architect → modelo usado

- reviewer → modelo usado

- explorer → modelo usado

## Files

Mostrar archivos creados/modificados.

## Model fallback

Si algún modelo solicitado no existe:

- modelo solicitado

- modelo realmente usado

- motivo

---

# REGLAS IMPORTANTES

1. NO inventar modelos.

2. NO inventar model IDs.

3. NO borrar configuración existente sin necesidad.

4. NO modificar código de aplicación para configurar agentes.

5. Solo modificar configuración de OpenCode y archivos de agentes.

6. Mantener configuración simple.

7. No crear más agentes de los solicitados.

8. No crear subagent chains infinitos.

9. Explorer, Architect y Reviewer son read-only.

10. Coder es principal agente de implementación.

11. Orchestrator decide cuándo delegar.

12. Orchestrator debe verificar trabajo de subagents.

13. No ejecutar cambios destructivos sin necesidad.

14. Si configuración existente entra en conflicto, analizarla antes de cambiarla.

15. Si falta algún modelo, elegir fallback razonable y documentarlo.

16. No detenerse solamente porque modelo preferido no existe.

17. Completar configuración con mejores alternativas disponibles.

---

# FINAL

Cuando todo esté configurado, dame:

1. modelos exactos usados

2. archivos creados/modificados

3. configuración final resumida

4. cualquier conflicto encontrado

5. cualquier fallback utilizado

6. cómo probar cada agente