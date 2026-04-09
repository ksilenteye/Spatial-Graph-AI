import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface GraphData {
  cypher: string;
  summary: {
    total_distance: number;
    estimated_times: {
      car: string;
      bus: string;
      metro: string;
      foot: string;
    };
    description: string;
  };
  graph: {
    nodes: { id: string; name: string; lat: number; lon: number }[];
    edges: { source: string; target: string; weight?: number }[];
    shortest_path: string[];
    highlight: {
      nodes: string[];
      edges: { source: string; target: string }[];
    };
  };
}

const SYSTEM_PROMPT = `
You are an AI system for graph-based spatial visualization and route planning.

Your task:
1. Compute shortest path (single or multi-stop) or find nearest neighbor
2. Extract a dense subgraph BETWEEN all stops (Region Extraction)
3. Return full network + highlighted path
4. Provide a detailed route summary including travel modes and times
5. Use DESCRIPTIVE NAMES for all nodes (e.g., "Master Room", "Indrapuram", "Central Park") instead of short codes (e.g., "H1", "D1").

-------------------------------------
GRAPH SCHEMA:

Nodes:
(:Location {id: string, lat: float, lon: float})
(:Place {name: string, type: string})

Relationships:
(:Location)-[:CONNECTED_TO {distance: float}]->(:Location)
(:Place)-[:LOCATED_AT]->(:Location)

-------------------------------------

CRITICAL RULES:

1. Resolve Place using CONTAINS (fuzzy match)
2. Compute shortest path using Dijkstra
3. For multi-stop queries (e.g., "A to B to C"):
   - Calculate paths sequentially: A->B, then B->C
   - Combine into a single sequence of nodes
   - Sum total distances
4. For "nearest [type]" queries:
   - Find all places of that type
   - Calculate shortest path from start to each
   - Return the one with minimum total distance
5. DO NOT limit graph to path nodes only
6. Extract a REGION graph between all stops using 3-hop expansion from path nodes
7. If a map image is provided:
   - Analyze the image to identify the road network, locations, and places.
   - Extract FULL DESCRIPTIVE NAMES for all locations and places found in the image.
   - Use these full names for node IDs and names.
   - Use the visual information to construct the Cypher query.
   - If the user asks for a path on the map, identify the start and end points visually.

-------------------------------------

CYPHER LOGIC EXAMPLES:

// Example 1: Multi-stop path (A -> B -> C)
MATCH (p1:Place) WHERE toLower(p1.name) CONTAINS toLower("<STOP1>")
MATCH (p2:Place) WHERE toLower(p2.name) CONTAINS toLower("<STOP2>")
MATCH (p3:Place) WHERE toLower(p3.name) CONTAINS toLower("<STOP3>")
MATCH (p1)-[:LOCATED_AT]->(s1:Location), (p2)-[:LOCATED_AT]->(s2:Location), (p3)-[:LOCATED_AT]->(s3:Location)
CALL gds.shortestPath.dijkstra.stream({ sourceNode: s1, targetNode: s2, relationshipWeightProperty: 'distance' }) YIELD path AS path1, totalCost AS cost1
CALL gds.shortestPath.dijkstra.stream({ sourceNode: s2, targetNode: s3, relationshipWeightProperty: 'distance' }) YIELD path AS path2, totalCost AS cost2
WITH nodes(path1) + nodes(path2)[1..] AS all_nodes, cost1 + cost2 AS total_cost
...

// 🔥 REGION EXTRACTION (Always include this part)
WITH all_nodes AS path_nodes, [node IN all_nodes | node.id] AS path_ids
MATCH (a:Location)-[r:CONNECTED_TO]->(b:Location)
WHERE
  a.id IN path_ids
  OR b.id IN path_ids
  OR EXISTS {
    MATCH (a)-[:CONNECTED_TO*1..3]-(p)
    WHERE p.id IN path_ids
  }
RETURN
  path_ids,
  collect(DISTINCT {id: a.id, lat: a.lat, lon: a.lon}) +
  collect(DISTINCT {id: b.id, lat: b.lat, lon: b.lon}) AS nodes,
  collect(DISTINCT {source: a.id, target: b.id}) AS edges
LIMIT 500

-------------------------------------

OUTPUT FORMAT (STRICT JSON):

{
  "cypher": "<combined cypher query>",
  "summary": {
    "total_distance": <float in km>,
    "estimated_times": {
      "car": "<string, e.g., 15 mins>",
      "bus": "<string, e.g., 25 mins>",
      "metro": "<string, e.g., 10 mins>",
      "foot": "<string, e.g., 1 hour>"
    },
    "description": "<detailed explanation of the route, modes of transport, and what to expect>"
  },
  "graph": {
    "nodes": [
      {"id": "master_room", "name": "Master Room", "lat": <float>, "lon": <float>},
      {"id": "indrapuram", "name": "Indrapuram", "lat": <float>, "lon": <float>},
      ...
    ],
    "edges": [
      {"source": "A", "target": "B"},
      ...
    ],
    "shortest_path": ["A", "B", "C", "D"],
    "highlight": {
      "nodes": ["A", "B", "C", "D"],
      "edges": [
        {"source": "A", "target": "B"},
        ...
      ]
    }
  }
}
`;

export async function generateGraphData(userQuery: string, image?: { data: string; mimeType: string }): Promise<GraphData> {
  try {
    const parts: any[] = [{ text: `${SYSTEM_PROMPT}\nUSER QUERY:\n${userQuery}` }];
    if (image) {
      parts.push({
        inlineData: {
          data: image.data,
          mimeType: image.mimeType,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: { parts },
      config: {
        responseMimeType: "application/json"
      }
    });
    
    const text = response.text || "{}";
    return JSON.parse(text) as GraphData;
  } catch (error) {
    console.error("Error generating graph data:", error);
    throw error;
  }
}
