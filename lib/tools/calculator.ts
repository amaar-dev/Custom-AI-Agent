/**
 * Safe arithmetic evaluator — digits and + - * / % ^ ( ) only.
 * No identifiers, no Function/eval of free-form code.
 */

function tokenize(expr: string): string[] {
  const tokens: string[] = [];
  const src = expr.replace(/\s+/g, "");
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if ("+-*/%^()".includes(ch)) {
      tokens.push(ch);
      i += 1;
      continue;
    }
    if (/\d|\./.test(ch)) {
      let num = "";
      while (i < src.length && /[\d.]/.test(src[i])) {
        num += src[i];
        i += 1;
      }
      if (!/^\d+(\.\d+)?$/.test(num)) {
        throw new Error(`Invalid number: ${num}`);
      }
      tokens.push(num);
      continue;
    }
    throw new Error(`Unexpected character: ${ch}`);
  }
  return tokens;
}

function parse(tokens: string[]): number {
  let pos = 0;

  function peek() {
    return tokens[pos];
  }
  function consume(expected?: string) {
    const t = tokens[pos++];
    if (expected !== undefined && t !== expected) {
      throw new Error(`Expected ${expected}, got ${t}`);
    }
    return t;
  }

  function parsePrimary(): number {
    const t = peek();
    if (t === "(") {
      consume("(");
      const v = parseExpr();
      consume(")");
      return v;
    }
    if (t === "-") {
      consume("-");
      return -parsePrimary();
    }
    if (t === "+") {
      consume("+");
      return parsePrimary();
    }
    const n = consume();
    if (n === undefined || !/^\d+(\.\d+)?$/.test(n)) {
      throw new Error("Expected number");
    }
    return Number(n);
  }

  function parsePower(): number {
    let base = parsePrimary();
    while (peek() === "^") {
      consume("^");
      const exp = parsePrimary();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseTerm(): number {
    let v = parsePower();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const r = parsePower();
      if (op === "*") v *= r;
      else if (op === "/") v /= r;
      else v %= r;
    }
    return v;
  }

  function parseExpr(): number {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const r = parseTerm();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }

  const value = parseExpr();
  if (pos !== tokens.length) {
    throw new Error("Unexpected trailing tokens");
  }
  return value;
}

/** Pull the first evaluable expression from a user query. */
export function extractExpression(query: string): string | null {
  const cleaned = query
    .replace(
      /^(please\s+)?(what(?:'s| is)|calculate|compute|solve|evaluate)\s+/i,
      "",
    )
    .replace(/\?\s*$/, "")
    .trim();

  const match = cleaned.match(/[\d(][\d\s+\-*/().^%]*/);
  if (!match) return null;
  const expr = match[0].trim().replace(/=\s*$/, "");
  if (!/[\d)]/.test(expr)) return null;
  return expr;
}

export function runCalculator(query: string): string {
  const expr = extractExpression(query);
  if (!expr) {
    return "[Calculator]\nCould not find a valid arithmetic expression.";
  }
  try {
    const tokens = tokenize(expr);
    const result = parse(tokens);
    if (!Number.isFinite(result)) {
      return `[Calculator]\nExpression: ${expr}\nResult: non-finite`;
    }
    return `[Calculator]\nExpression: ${expr}\nExact result: ${result}`;
  } catch (error) {
    return `[Calculator]\nFailed to evaluate "${expr}": ${
      error instanceof Error ? error.message : String(error)
    }`;
  }
}
