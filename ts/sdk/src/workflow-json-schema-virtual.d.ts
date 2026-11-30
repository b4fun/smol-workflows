declare module "workflow:json-schema" {
  type JSONSchema = import("./json-schema.js").JSONSchema;
  type JSONSchemaObject = import("./json-schema.js").JSONSchemaObject;
  type JSONSchemaType = import("./json-schema.js").JSONSchemaType;
  type JSONSchemaValue = import("./json-schema.js").JSONSchemaValue;
  type WithKeywords<Options, Keywords> = Omit<Options, keyof Keywords> & Keywords;

  type PrimitiveBuilder<Kind extends JSONSchemaType> = <const Options extends JSONSchemaObject = {}>(
    options?: Options,
  ) => WithKeywords<Options, { type: Kind }>;

  type CompositionBuilder<Keyword extends "anyOf" | "allOf" | "oneOf"> = <
    const Members extends readonly [JSONSchema, ...JSONSchema[]],
    const Options extends JSONSchemaObject = {},
  >(members: Members, options?: Options) => WithKeywords<Options, Record<Keyword, Members>>;

  export function schema<const Schema extends JSONSchema>(value: Schema): Schema;
  export const string: PrimitiveBuilder<"string">;
  export const number: PrimitiveBuilder<"number">;
  export const integer: PrimitiveBuilder<"integer">;
  export const boolean: PrimitiveBuilder<"boolean">;
  const nullSchema: PrimitiveBuilder<"null">;
  export { nullSchema as null };

  export function array<const Items extends JSONSchema, const Options extends JSONSchemaObject = {}>(
    items: Items,
    options?: Options,
  ): WithKeywords<Options, { type: "array"; items: Items }>;

  /** By default, every listed property is required and additional properties are disallowed. */
  export function object<
    const Properties extends Record<string, JSONSchema>,
    const Options extends JSONSchemaObject = {},
  >(properties: Properties, options?: Options): WithKeywords<
    WithKeywords<{ required: readonly (keyof Properties & string)[]; additionalProperties: false }, Options>,
    { type: "object"; properties: Properties }
  >;

  export function literal<const Value extends JSONSchemaValue, const Options extends JSONSchemaObject = {}>(
    value: Value,
    options?: Options,
  ): WithKeywords<Options, { const: Value }>;

  export function enumeration<
    const Values extends readonly [JSONSchemaValue, ...JSONSchemaValue[]],
    const Options extends JSONSchemaObject = {},
  >(values: Values, options?: Options): WithKeywords<Options, { enum: Values }>;

  export const union: CompositionBuilder<"anyOf">;
  export const allOf: CompositionBuilder<"allOf">;
  export const oneOf: CompositionBuilder<"oneOf">;

  export function not<const Schema extends JSONSchema, const Options extends JSONSchemaObject = {}>(
    schema: Schema,
    options?: Options,
  ): WithKeywords<Options, { not: Schema }>;

  export function nullable<const Schema extends JSONSchema, const Options extends JSONSchemaObject = {}>(
    schema: Schema,
    options?: Options,
  ): WithKeywords<Options, { anyOf: readonly [Schema, { type: "null" }] }>;

  export function ref<const Reference extends string, const Options extends JSONSchemaObject = {}>(
    reference: Reference,
    options?: Options,
  ): WithKeywords<Options, { $ref: Reference }>;
}
