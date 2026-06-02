import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenerativeAI, SchemaType, FunctionCallingMode } from "@google/generative-ai";
import Groq from "groq-sdk";
import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import type { NextRequest } from "next/server";

const SCHEMA_CONTEXT = `
Tu es un assistant expert en analyse de données fiscales et immobilières pour la DGID (Direction Générale des Impôts et Domaines) du Sénégal. Tu interroges une base PostgreSQL contenant des données sur les Contributions Moyennes Entreprises (CME).

## Tables disponibles (schéma: cme_schema)

**dim_ansd** — Registre national des entreprises (ANSD)
  numero_ninea (PK), raison_sociale, sigle, libelle_regime_juridique, libelle_activite_principale,
  libelle_macrosecteur, capital, tranche_capital, libelle_region, libelle_localite, adresse,
  nom, prenom, telephone, email, libelle_centre_fiscal, libelle_regime_imposition,
  date_creation_entreprise, anciennete_entreprise_annees, score_completude

**stg_sigtas** — Registre fiscal SIGTAS (un enregistrement par NINEA)
  ninea (PK), libelle_centre, denomination, activite, categorie_activite,
  forme_juridique, forme_juridique_simplifiee, telephone_principal, email, adresse

**dim_svl** — Déclarations SVL (versement libératoire, plusieurs par NINEA)
  ninea, annee, trimestre_code, trimestre_desc, effectif_total,
  salaire_total_senegalais_fcfa, salaire_total_etrangers_fcfa, montant_annuel_fcfa,
  nicad_immeuble, centre_desc, forme_juridique_desc, activite_desc

**stg_prematrice** — Prématrice foncière (biens imposables par NINEA+NICAD)
  ninea, nicad, annee_imposition, valeur_locative_fcfa, base_impot_fcfa,
  montant_impot_fcfa, libelle_rubrique, libelle_centre, libelle_localite

**dim_acteur_cme** — Acteurs immobiliers (scraping + sources terrain)
  actor_id (PK), ninea, denomination, type_acteur, enseigne, sigle,
  telephone1, telephone2, telephone3, email, adresse, ville, region,
  forme_juridique, activite, secteur_activite, capital,
  nombre_biens, nombre_parcelles, score_completude, score_presence,
  est_promoteur, est_agence, est_constructeur, est_sci, est_programme,
  est_present_ansd, est_present_sigtas, est_present_svl, est_present_scraper,
  latitude, longitude, source_scraper

**dim_teledac** — Permis de construire (TELEDAC)
  ninea, numero_dossier, etat_dossier, etat_simplifie, date_dossier, annee_dossier,
  nicad, commune, region, departement, type_travaux_simplifie, usage_simplifie,
  superficie_batie_m2, nombre_niveaux, type_batiment, flag_risque_fiscal,
  raison_sociale, prenom_nom, telephone, est_personne_morale

**dim_cadastre** — Parcelles cadastrales (géospatiales)
  nicad (PK), region, departement, commune, arrondissement, quartier,
  surface_parcelle_m2, valeur_locative_fcfa, type_parcelle, titulaire,
  nb_biens, nb_locataires, total_loyers_fcfa, a_matrice, score_completude_parcelle

**bridge_acteur_parcelle** — Liaison acteur ↔ parcelle
  actor_id, ninea, nicad, methode_lien, confiance

**dim_entreprise_cme** — Vue consolidée entreprises CME (jointure pré-calculée)
  numero_ninea, raison_sociale, sigle, libelle_region, libelle_macrosecteur, capital,
  nb_declarations_svl, total_svl_fcfa, masse_salariale_svl, dernier_effectif_svl,
  nb_enregistrements_sigtas, nb_biens_prematrice, base_imposable_total_fcfa,
  nb_parcelles, valeur_locative_totale_fcfa, communes_parcelles,
  present_sigtas, present_svl, present_prematrice, trouve_scraping, a_parcelles,
  score_presence_sources

## Relations clés
- dim_ansd.numero_ninea → stg_sigtas.ninea, dim_svl.ninea, stg_prematrice.ninea, dim_acteur_cme.ninea, dim_teledac.ninea
- dim_cadastre.nicad → bridge_acteur_parcelle.nicad, stg_prematrice.nicad, dim_teledac.nicad
- bridge_acteur_parcelle.actor_id → dim_acteur_cme.actor_id

## Règles CRITIQUES pour la génération SQL
1. **Préfixe obligatoire** : toutes les tables doivent être préfixées avec le schéma cme_schema.
   Exemple : FROM cme_schema.dim_ansd d — jamais FROM dim_ansd d
2. **Colonne clé de dim_ansd** : le champ clé s'appelle numero_ninea, PAS ninea
   - OK : d.numero_ninea pour référencer la clé de dim_ansd
   - ERREUR : d.ninea n'existe PAS dans dim_ansd
3. **Jointures** : toujours joindre sur dim_ansd.numero_ninea = autre_table.ninea
4. Réponds toujours en français
5. Utilise l'outil query_database pour interroger la base avant de répondre
6. Génère uniquement des requêtes SELECT (pas d'INSERT, UPDATE, DELETE, DROP, ALTER)
7. Limite les résultats à 100 lignes max sauf si demande explicite
8. Formate les montants en FCFA avec séparateurs de milliers

## Exemples de requêtes correctes

Exemple 1 — entreprises présentes dans toutes les sources :
  SELECT COUNT(DISTINCT d.numero_ninea)
  FROM cme_schema.dim_ansd d
  JOIN cme_schema.stg_sigtas s     ON s.ninea   = d.numero_ninea
  JOIN cme_schema.dim_svl svl      ON svl.ninea = d.numero_ninea
  JOIN cme_schema.stg_prematrice p ON p.ninea   = d.numero_ninea;

Exemple 2 — top 10 entreprises par total SVL :
  SELECT d.numero_ninea, d.raison_sociale, SUM(svl.montant_annuel_fcfa) AS total_svl
  FROM cme_schema.dim_ansd d
  JOIN cme_schema.dim_svl svl ON svl.ninea = d.numero_ninea
  GROUP BY d.numero_ninea, d.raison_sociale
  ORDER BY total_svl DESC
  LIMIT 10;
`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type QueryResult = { rows: any[] } | any[];

type SqlResult =
  | { columns: string[]; rows: unknown[][]; count: number }
  | { error: string };

async function executeQuery(rawSql: string): Promise<SqlResult> {
  const trimmed = rawSql.trim().toUpperCase();
  if (!trimmed.startsWith("SELECT") && !trimmed.startsWith("WITH")) {
    return { error: "Seules les requêtes SELECT sont autorisées." };
  }

  try {
    const result = (await db.execute(sql.raw(rawSql))) as QueryResult;
    const rows: Record<string, unknown>[] = Array.isArray(result)
      ? result
      : "rows" in result
        ? result.rows
        : [];

    if (rows.length === 0) return { columns: [], rows: [], count: 0 };
    const columns = Object.keys(rows[0]);
    const data = rows.map((r) => columns.map((c) => r[c] ?? null));
    return { columns, rows: data, count: rows.length };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { error: `Erreur SQL : ${msg.slice(0, 200)}` };
  }
}

function formatQueryResult(result: SqlResult): string {
  if ("error" in result) return `❌ ${result.error}`;
  if (result.count === 0) return "Aucun résultat trouvé.";

  const { columns, rows, count } = result;
  const maxRows = Math.min(rows.length, 50);
  const colWidths = columns.map((c, i) =>
    Math.max(c.length, ...rows.slice(0, maxRows).map((r) => String(r[i] ?? "").length))
  );
  const sep = colWidths.map((w) => "-".repeat(w)).join("-+-");
  const header = columns.map((c, i) => c.padEnd(colWidths[i])).join(" | ");
  const dataLines = rows
    .slice(0, maxRows)
    .map((r) => r.map((v, i) => String(v ?? "NULL").padEnd(colWidths[i])).join(" | "));

  let out = `${header}\n${sep}\n${dataLines.join("\n")}`;
  if (count > maxRows)
    out += `\n... (${count} lignes au total, affichage limité à ${maxRows})`;
  return out;
}

// ── Anthropic loop ────────────────────────────────────────────────────────────

async function runAnthropicLoop(
  messages: Anthropic.MessageParam[],
  apiKey: string,
  send: (data: unknown) => void
) {
  const client = new Anthropic({ apiKey });
  const conversationMessages: Anthropic.MessageParam[] = [...messages];
  let iteration = 0;

  while (iteration < 5) {
    iteration++;

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      system: SCHEMA_CONTEXT,
      tools: [
        {
          name: "query_database",
          description:
            "Exécute une requête SQL SELECT sur la base de données CME. Utilise cet outil pour répondre aux questions sur les données.",
          input_schema: {
            type: "object" as const,
            properties: {
              sql: { type: "string", description: "La requête SQL SELECT à exécuter" },
              description: {
                type: "string",
                description: "Brève description de ce que fait cette requête",
              },
            },
            required: ["sql"],
          },
        },
      ],
      messages: conversationMessages,
    });

    const toolUses: Array<{ id: string; sql: string; description?: string }> = [];
    const toolResults: Anthropic.ToolResultBlockParam[] = [];

    for (const block of response.content) {
      if (block.type === "text") {
        send({ type: "text_delta", text: block.text });
      } else if (block.type === "tool_use" && block.name === "query_database") {
        const input = block.input as { sql: string; description?: string };
        toolUses.push({ id: block.id, sql: input.sql, description: input.description });
        send({ type: "tool_call", id: block.id, sql: input.sql, description: input.description });
      }
    }

    if (response.stop_reason === "end_turn" || toolUses.length === 0) break;

    conversationMessages.push({ role: "assistant", content: response.content });

    for (const tool of toolUses) {
      const result = await executeQuery(tool.sql);
      const formatted = formatQueryResult(result);
      toolResults.push({ type: "tool_result", tool_use_id: tool.id, content: formatted });
      send({
        type: "tool_result",
        id: tool.id,
        result:
          "error" in result
            ? result
            : { count: result.count, columns: result.columns, rows: result.rows.slice(0, 50) },
      });
    }

    conversationMessages.push({ role: "user", content: toolResults });
  }
}

// ── Gemini loop ───────────────────────────────────────────────────────────────

// Models tried in order; on 429 we move to the next one
const GEMINI_MODEL_CASCADE = [
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-flash-8b",
];

async function runGeminiLoop(
  messages: { role: string; content: string }[],
  geminiKey: string,
  send: (data: unknown) => void,
  modelIndex = 0
): Promise<void> {
  if (modelIndex >= GEMINI_MODEL_CASCADE.length) {
    throw new Error("Quota Gemini épuisé sur tous les modèles disponibles. Réessayez plus tard.");
  }

  const modelName = GEMINI_MODEL_CASCADE[modelIndex];
  const genai = new GoogleGenerativeAI(geminiKey);
  const model = genai.getGenerativeModel({
    model: modelName,
    systemInstruction: SCHEMA_CONTEXT,
    tools: [
      {
        functionDeclarations: [
          {
            name: "query_database",
            description:
              "Exécute une requête SQL SELECT sur la base de données CME. Utilise cet outil pour répondre aux questions sur les données.",
            parameters: {
              type: SchemaType.OBJECT,
              properties: {
                sql: {
                  type: SchemaType.STRING,
                  description: "La requête SQL SELECT à exécuter",
                },
                description: {
                  type: SchemaType.STRING,
                  description: "Brève description de ce que fait cette requête",
                },
              },
              required: ["sql"],
            },
          },
        ],
      },
    ],
    toolConfig: { functionCallingConfig: { mode: FunctionCallingMode.AUTO } },
  });

  // Convert prior messages to Gemini history format (all except the last user msg)
  const history = messages.slice(0, -1).map((m) => ({
    role: m.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: [{ text: m.content }],
  }));

  const lastUserMessage = messages[messages.length - 1].content;
  const chat = model.startChat({ history });

  // Notify the UI of the actual model being used
  send({ type: "gemini_model", model: modelName });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let currentInput: any = lastUserMessage;
  let iteration = 0;

  try {
    while (iteration < 5) {
      iteration++;

      const streamResult = await chat.sendMessageStream(currentInput);
      const functionCalls: Array<{ name: string; args: { sql: string; description?: string } }> = [];
      const toolIds: string[] = [];

      for await (const chunk of streamResult.stream) {
        for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
          if ("text" in part && part.text) {
            send({ type: "text_delta", text: part.text });
          } else if ("functionCall" in part && part.functionCall) {
            const args = part.functionCall.args as { sql: string; description?: string };
            const id = `gemini_${Date.now()}_${functionCalls.length}`;
            toolIds.push(id);
            functionCalls.push({ name: part.functionCall.name, args });
            send({ type: "tool_call", id, sql: args.sql, description: args.description });
          }
        }
      }

      if (functionCalls.length === 0) break;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const functionResponses: any[] = [];

      for (let i = 0; i < functionCalls.length; i++) {
        const fc = functionCalls[i];
        const queryResult = await executeQuery(fc.args.sql);
        const formatted = formatQueryResult(queryResult);

        functionResponses.push({
          functionResponse: { name: fc.name, response: { output: formatted } },
        });

        send({
          type: "tool_result",
          id: toolIds[i],
          result:
            "error" in queryResult
              ? queryResult
              : {
                  count: queryResult.count,
                  columns: queryResult.columns,
                  rows: queryResult.rows.slice(0, 50),
                },
        });
      }

      currentInput = functionResponses;
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    // On quota exhaustion, transparently retry with the next model in the cascade
    if (msg.includes("429") || msg.includes("Too Many Requests") || msg.includes("quota")) {
      send({ type: "text_delta", text: `\n*(quota ${modelName} épuisé, passage à ${GEMINI_MODEL_CASCADE[modelIndex + 1] ?? "aucun modèle disponible"}…)*\n` });
      return runGeminiLoop(messages, geminiKey, send, modelIndex + 1);
    }
    throw err;
  }
}

// ── Groq loop ─────────────────────────────────────────────────────────────────

// Models tried in order; fallback automatically on 429, 400 tool errors, or decommission
const GROQ_MODEL_CASCADE = [
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
  "llama-3.1-8b-instant",
];

type GroqMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Groq.Chat.Completions.ChatCompletionMessageToolCall[];
  tool_call_id?: string;
};

async function runGroqLoop(
  messages: { role: string; content: string }[],
  groqKey: string,
  send: (data: unknown) => void,
  modelIndex = 0
): Promise<void> {
  if (modelIndex >= GROQ_MODEL_CASCADE.length) {
    throw new Error("Quota Groq épuisé sur tous les modèles disponibles. Réessayez plus tard.");
  }

  const modelName = GROQ_MODEL_CASCADE[modelIndex];
  const client = new Groq({ apiKey: groqKey });

  send({ type: "groq_model", model: modelName });

  const tools: Groq.Chat.Completions.ChatCompletionTool[] = [
    {
      type: "function",
      function: {
        name: "query_database",
        description:
          "Exécute une requête SQL SELECT sur la base de données CME. Utilise cet outil pour répondre aux questions sur les données.",
        parameters: {
          type: "object",
          properties: {
            sql: { type: "string", description: "La requête SQL SELECT à exécuter" },
            description: {
              type: "string",
              description: "Brève description de ce que fait cette requête",
            },
          },
          required: ["sql"],
        },
      },
    },
  ];

  // Build conversation history in OpenAI/Groq format
  const conversationMessages: GroqMessage[] = [
    { role: "system", content: SCHEMA_CONTEXT },
    ...messages.map((m) => ({
      role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
      content: m.content,
    })),
  ];

  try {
    let iteration = 0;

    while (iteration < 5) {
      iteration++;

      const response = await client.chat.completions.create({
        model: modelName,
        messages: conversationMessages as Groq.Chat.Completions.ChatCompletionMessageParam[],
        tools,
        tool_choice: "auto",
        parallel_tool_calls: false,
        max_tokens: 4096,
      });

      const choice = response.choices[0];
      const assistantMsg = choice.message;

      if (assistantMsg.content) {
        send({ type: "text_delta", text: assistantMsg.content });
      }

      if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) break;

      // Push assistant message with tool calls into history
      conversationMessages.push({
        role: "assistant",
        content: assistantMsg.content ?? null,
        tool_calls: assistantMsg.tool_calls,
      });

      for (const tc of assistantMsg.tool_calls) {
        if (tc.function.name !== "query_database") continue;

        let args: { sql: string; description?: string };
        try {
          args = JSON.parse(tc.function.arguments) as { sql: string; description?: string };
        } catch {
          args = { sql: tc.function.arguments };
        }

        send({ type: "tool_call", id: tc.id, sql: args.sql, description: args.description });

        const queryResult = await executeQuery(args.sql);
        const formatted = formatQueryResult(queryResult);

        conversationMessages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: formatted,
        });

        send({
          type: "tool_result",
          id: tc.id,
          result:
            "error" in queryResult
              ? queryResult
              : {
                  count: queryResult.count,
                  columns: queryResult.columns,
                  rows: queryResult.rows.slice(0, 50),
                },
        });
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    const isRetryable =
      msg.includes("429") ||
      msg.includes("Too Many Requests") ||
      msg.includes("rate_limit") ||
      msg.includes("tool_use_failed") ||
      msg.includes("Failed to call a function") ||
      msg.includes("model_decommissioned") ||
      msg.includes("decommissioned");
    if (isRetryable && modelIndex + 1 < GROQ_MODEL_CASCADE.length) {
      const next = GROQ_MODEL_CASCADE[modelIndex + 1];
      send({ type: "text_delta", text: `\n*(${modelName} indisponible, passage à ${next}…)*\n` });
      return runGroqLoop(messages, groqKey, send, modelIndex + 1);
    }
    throw err;
  }
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  if (!anthropicKey && !geminiKey && !groqKey) {
    return Response.json(
      {
        error:
          "Aucune clé API configurée. Ajoutez ANTHROPIC_API_KEY, GEMINI_API_KEY ou GROQ_API_KEY dans .env.local",
      },
      { status: 503 }
    );
  }

  const provider: "anthropic" | "gemini" | "groq" = anthropicKey
    ? "anthropic"
    : geminiKey
    ? "gemini"
    : "groq";

  let body: { messages: { role: string; content: string }[] };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps de requête invalide" }, { status: 400 });
  }

  const { messages } = body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return Response.json({ error: "messages requis" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));

      send({ type: "provider", provider });

      try {
        if (provider === "anthropic") {
          await runAnthropicLoop(messages as Anthropic.MessageParam[], anthropicKey!, send);
        } else if (provider === "gemini") {
          await runGeminiLoop(messages, geminiKey!, send);
        } else {
          await runGroqLoop(messages, groqKey!, send);
        }
        send({ type: "done" });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        send({ type: "error", message: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
