// Convert our Zod v3 AI output schemas into Groq Strict Mode JSON Schema.
// Strict Mode requirements: all object properties required, additionalProperties: false,
// no $refs, and only supported JSON Schema keywords (type, enum, properties, items, anyOf).

function unwrap(schema) {
  const def = schema?._def;
  if (!def) return schema;
  if (def.typeName === 'ZodEffects' || def.typeName === 'ZodDefault' || def.typeName === 'ZodOptional' || def.typeName === 'ZodNullable' || def.typeName === 'ZodBranded') {
    return unwrap(def.schema || def.innerType);
  }
  return schema;
}

function convert(schema) {
  const s = unwrap(schema);
  const def = s?._def;
  const typeName = def?.typeName;

  switch (typeName) {
    case 'ZodObject': {
      const properties = {};
      const required = [];
      for (const [key, value] of Object.entries(def.shape())) {
        properties[key] = convert(value);
        required.push(key);
      }
      return { type: 'object', properties, required, additionalProperties: false };
    }
    case 'ZodString':
      return { type: 'string' };
    case 'ZodNumber':
      return { type: def.checks?.some((c) => c.kind === 'int') ? 'integer' : 'number' };
    case 'ZodBoolean':
      return { type: 'boolean' };
    case 'ZodEnum':
      return { type: 'string', enum: [...def.values] };
    case 'ZodNativeEnum':
      return { type: 'string', enum: Object.values(def.values).filter((v) => typeof v === 'string') };
    case 'ZodLiteral':
      return { type: typeof def.value, enum: [def.value] };
    case 'ZodArray':
      return { type: 'array', items: convert(def.type) };
    case 'ZodUnion':
    case 'ZodDiscriminatedUnion': {
      const options = def.options
        ? def.options.map(convert)
        : [...def.optionsMap.values()].map(convert);
      return { anyOf: options };
    }
    case 'ZodRecord':
      return { type: 'object', additionalProperties: convert(def.valueType) };
    default:
      // Permissive fallback; Zod still validates the parsed result.
      return {};
  }
}

export function zodToStrictJsonSchema(zodSchema, name = 'structured_output') {
  const schema = convert(zodSchema);
  return {
    name: String(name).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'structured_output',
    strict: true,
    schema,
  };
}
