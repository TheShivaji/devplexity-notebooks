# Development Learning Notes (Code Issues & Concepts)

> Yeh file aapke project ke dauraan aane wale har code concept, bug, aur issue ko **simple Hinglish + real examples** ke saath save karne ke liye hai, taaki development ke baad aap aaram se sab revise kar sakein.

---

## Index
1. [Express `asyncHandler` (`server/src/utils/acync-handler.ts`)](#1-express-asynchandler-serversrcutilsacync-handler.ts)
2. [Zod `z.infer<typeof schema>` (`server/src/validators/workspace.validators.ts`)](#2-zod-zinfertypeof-schema-serversrcvalidatorsworkspace.validators.ts)
3. [Zod `.partial()` aur `.refine()` (`updateWorkspaceSchema`)](#3-zod-partial-aur-refine-updateworkspaceschema)
4. [Prisma `workspaceSelect` & `satisfies Prisma.WorkspaceSelect` (`server/src/repository/workspace.repository.ts`)](#4-prisma-workspaceselect--satisfies-prismaworkspaceselect-serversrcrepositoryworkspace.repository.ts)

---

## 1. Express `asyncHandler` (`server/src/utils/acync-handler.ts`)

### Ye code kya karta hai? (Simple 1-line matlab)
Jab aap kisi Express API route mein `async / await` use karte ho aur wahan koi error aata hai (jaise database fail ho gaya ya aapne `throw new ValidationError(...)` kiya), toh `ascyncHandler` us error ko **automatically pakad kar Express ke Error Middleware (`next(err)`) ke paas bhej deta hai** — taaki aapko har route mein baar-baar `try / catch` na likhna pade.

---

### Bina `ascyncHandler` ke kya problem hoti hai?

Maan lo aap ek user register karne ki API likh rahe ho:

```ts
// ❌ Bina wrapper ke — har route mein try/catch likhna padta hai
app.post('/register', async (req, res, next) => {
  try {
    if (!req.body.email) {
      throw new ValidationError('Email zaroori hai');
    }

    const user = await db.insert(users).values(req.body);
    res.status(201).json(user);
  } catch (error) {
    next(error); // Error ko Express ke error middleware tak bhejne ke liye
  }
});
```

Agar aapke project mein 30 API routes hain, toh 30 jagah `try { ... } catch (error) { next(error); }` likhna padega. Code ganda aur repetitive ho jayega.

Ab `ascyncHandler` use karne par wahi code aisa ho jata hai:

```ts
// ✅ Wrapper ke saath — clean code, koi try/catch nahi!
app.post(
  '/register',
  ascyncHandler(async (req, res) => {
    if (!req.body.email) {
      throw new ValidationError('Email zaroori hai');
    }

    const user = await db.insert(users).values(req.body);
    res.status(201).json(user);
  })
);
```

---

### Code ko tukdon mein samjho (Line-by-Line)

Aapki file `server/src/utils/acync-handler.ts` ka code yeh hai:

```ts
import type { Request, Response, NextFunction, RequestHandler } from 'express';

type acyncHandlerTyep = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void>;

export const ascyncHandler = (handler: acyncHandlerTyep): RequestHandler => {
  return (req, res, next) => {
    void handler(req, res, next).catch(next);
  };
};
```

#### Step 1: `import type { ... } from 'express'`
- `Request`: User ne jo request bheji (`req.body`, `req.params`, `req.headers`).
- `Response`: Jo jawab server wapas bhejega (`res.status(200).json(...)`).
- `NextFunction`: Ek function jo Express ko bolta hai *"ab agle middleware par jao"* — ya agar usme error pass karein `next(err)`, toh seedha **Error Handler Middleware** par jao.
- `RequestHandler`: Express ka standard type jo batata hai ki ek route function `(req, res, next) => void` jaisa dikhta hai.
- `import type` ka matlab yeh sirf TypeScript checking ke liye hai, final JavaScript mein hat jayega.

#### Step 2: `type acyncHandlerTyep = ...`
```ts
type acyncHandlerTyep = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void>;
```
Yeh ek rule (type) banata hai:
- `ascyncHandler(...)` ke andar jo function pass kiya jayega (`handler`), usme 3 cheezein aa sakti hain: `(req, res, next)`.
- Aur woh function ek `Promise` return karega (kyunki `async` function hamesha Promise return karta hai).

#### Step 3: Function ke andar Function (Wrapper kaise banta hai?)
```ts
export const ascyncHandler = (handler: acyncHandlerTyep): RequestHandler => {
  return (req, res, next) => {
    void handler(req, res, next).catch(next);
  };
};
```
Yeh part sabse confusing lagta hai beginners ko — ise ek **Gift Wrapper** ki tarah samjho:
1. Aap `ascyncHandler(aapkaAsyncFunction)` call karte ho **server start hote waqt** (route register karte time).
2. `ascyncHandler` turant aapka function chalata **nahi** hai! Woh uski jagah Express ko ek naya function `(req, res, next) => { ... }` bana kar de deta hai.
3. Baad mein jab koi user `/register` par request bhejta hai, tab Express us inner function `(req, res, next)` ko chalata hai.
4. Uske andar `handler(req, res, next)` call hota hai (yaani aapka asli `async` controller chalta hai).

#### Step 4: `.catch(next)` kya hai? (Sabse important line!)
JavaScript mein jab aap likhte ho:
```ts
handler(req, res, next).catch(next)
```
Iska matlab bilkul same hai jaise aap likho:
```ts
handler(req, res, next).catch((err) => next(err))
```
Kyunki `.catch(...)` ko ek callback function chahiye hota hai jo `err` accept kare, aur `next` khud ek function hai jo `next(err)` accept karta hai — isliye `.catch(next)` short form mein error ko seedha `next` mein pass kar deta hai!

#### Step 5: `void` kyu likha hai aage?
```ts
void handler(req, res, next).catch(next);
```
- `handler(...).catch(next)` ek Promise return karta hai.
- Express ka `RequestHandler` return value ki ummeed nahi rakhta (`void`).
- TypeScript/ESLint kabhi-kabhi warning deta hai: *"Promise return hua par aapne use `await` nahi kiya!"* (`no-floating-promises`).
- `void` likhne se TypeScript ko pata chal jata hai ki hum jaan-boojh kar is Promise ko yahin fire-and-forget kar rahe hain (kyunki error `.catch(next)` pehle hi handle kar lega).

---

### Real Flow Example (`api-error.ts` ke saath)

Maan lo aapke `server.ts` mein ek global error middleware laga hai aur route mein `ValidationError` (`server/src/types/api-error.ts` se) throw hota hai:

```ts
import { ValidationError } from './types/api-error';
import { ascyncHandler } from './utils/acync-handler';

// 1. Route
app.post(
  '/notebook',
  ascyncHandler(async (req, res) => {
    const { title } = req.body;

    if (!title) {
      // Yahan error throw hua -> Promise reject ho gaya
      throw new ValidationError('Title dena zaroori hai');
    }

    res.status(201).json({ title });
  })
);

// 2. Global Error Middleware (hamesha routes ke neeche lagta hai, 4 parameters hote hain)
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Server error',
  });
});
```

**Flow jab `title` missing ho:**
1. User `POST /notebook` bhejta hai bina `title` ke.
2. `ascyncHandler` ka inner function chalta hai -> `handler(req, res, next)` call hota hai.
3. `throw new ValidationError(...)` ki wajah se Promise **reject** hota hai.
4. `.catch(next)` trigger hota hai -> `next(ValidationError)` call hota hai.
5. Express beech ke saare normal middlewares skip karke seedha **4-argument wale Error Middleware** `(err, req, res, next)` ko chalata hai.
6. User ko clean JSON response milta hai:
   ```json
   {
     "success": false,
     "message": "Title dena zaroori hai"
   }
   ```

---

### Is code mein dhyan dene layak cheezein / improvements

1. **Spelling typos (baad mein clean kar sakte ho):**
   - File naam: `acync-handler.ts` -> `async-handler.ts`
   - Type naam: `acyncHandlerTyep` -> `AsyncHandlerType`
   - Function naam: `ascyncHandler` -> `asyncHandler`

2. **`Promise<void>` ki limitation:**
   Agar kabhi kisi controller mein aapne galti se `return res.json(...)` likh diya:
   ```ts
   ascyncHandler(async (req, res) => {
     return res.json({ ok: true }); // ❌ Type error aa sakta hai kyunki res.json() Response return karta hai, void nahi
   })
   ```
   Agar `Promise<void>` ki jagah `Promise<unknown>` kar do toh `return res.json(...)` aur bina `return` wale dono functions bina error ke chalenge.

3. **Synchronous throw ka edge case:**
   Agar koi non-async function pass kar diya jaye jo Promise return karne se pehle hi `throw` kar de, toh `.catch()` call hone se pehle crash ho sakta hai. Zyada safe version yeh hota hai:
   ```ts
   Promise.resolve(handler(req, res, next)).catch(next);
   ```

4. **Express 5 Note (`server/package.json`):**
   Aapke project mein `"express": "^5.3.0"` installed hai. Express 5 mein async errors built-in bhi catch ho jaate hain, lekin `asyncHandler` wrapper use karne se koi nuksan nahi hai — aur TypeScript typing + Express 4 compatibility ke liye yeh standard pattern hai.

5. **`server/src/types/api-error.ts` ke liye ek chhota note:**
   Abhi `api-error.ts` mein `AppError` aur `NonFoundError` par `export` nahi laga hai (sirf `ValidationError`, `UnauthorizedError`, `ConflictError` exported hain), aur `AppError` mein `this.name = "ApiError"` likha hai. Jab global error middleware banaoge tab `export class AppError` aur `NotFoundError` check kar lena.

---

## 2. Zod `z.infer<typeof schema>` (`server/src/validators/workspace.validators.ts`)

### Ye code kya karta hai? (Simple 1-line matlab)
Yeh dono lines aapke **Zod validation schema** (`createWorkspaceSchema` aur `updateWorkspaceSchema`) ko dekh kar **automatically TypeScript `type`** bana deti hain — taaki aapko alag se manual `interface` ya `type` dobara na likhna pade!

```ts
export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
```

---

### Bina `z.infer` ke kya problem hoti hai?

Maan lo aapne Zod schema likha aur alag se TypeScript type bhi haath se likha:

```ts
// ❌ Do jagah same cheez likhni padti (Double mehnat + galti ka chance)
const createWorkspaceSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(8).optional(),
  defaultModel: z.enum(["gpt-4o-mini", "gpt-4o"]).optional(),
});

// Haath se dobara type likhna padega:
type CreateWorkspaceInput = {
  title: string;
  description?: string;
  icon?: string;
  defaultModel?: "gpt-4o-mini" | "gpt-4o";
};
```

**Problem:** Kal ko agar aapne schema mein ek naya field `color` add kiya aur `type` update karna bhool gaye, toh validation aur TypeScript type mismatch ho jayenge!

**Solution (`z.infer`):** Schema ko ek hi baar likho (**Single Source of Truth**), aur TypeScript ka type Zod se auto-generate karwa lo.

---

### Ek-ek shabd ko samjho:

#### 1. `createWorkspaceSchema` kya hai?
Yeh ek **Runtime JavaScript object** hai (jab server chalta hai tab user ke `req.body` ko check karta hai):
```ts
export const createWorkspaceSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(8).optional(),
  defaultModel: z.enum(CHAT_MODELS).optional(),
});
```

#### 2. `typeof createWorkspaceSchema` kyu likha?
- `createWorkspaceSchema` ek **value (variable)** hai, TypeScript type **nahi** hai.
- TypeScript ke `<...>` (generics) ke andar aap seedha variable nahi daal sakte — wahan sirf **type** jata hai.
- `typeof createWorkspaceSchema` TypeScript ko bolta hai: *"Is variable ka jo internal type/structure hai, woh nikaal kar lao."*

#### 3. `z.infer<...>` kya karta hai?
- `z.infer<...>` Zod ka ek helper type hai.
- Yeh schema ke complex TypeScript structure ko padh kar ek **clean, simple data type** nikaal deta hai.

Toh behind the scenes TypeScript ke liye `CreateWorkspaceInput` bilkul is tarah ban jata hai:
```ts
type CreateWorkspaceInput = {
  title: string;
  description?: string;
  icon?: string;
  defaultModel?: "gpt-4o-mini" | "gpt-4o";
};
```

Aur `UpdateWorkspaceInput` (kyunki `updateWorkspaceSchema` mein `.partial()` laga hai, jiska matlab hai har field optional hai):
```ts
type UpdateWorkspaceInput = {
  title?: string;
  description?: string;
  icon?: string;
  defaultModel?: "gpt-4o-mini" | "gpt-4o";
};
```

---

### Aas-paas ki extra lines bhi samjho (Context ke liye)

1. **`as const` (`CHAT_MODELS` par):**
   ```ts
   export const CHAT_MODELS = ["gpt-4o-mini", "gpt-4o"] as const;
   ```
   - Bina `as const` ke TypeScript isko normal `string[]` (koi bhi string array) samajhta hai.
   - `as const` lagane se TypeScript ko exact values pata rehti hain (`readonly ["gpt-4o-mini", "gpt-4o"]`), jisse `z.enum(CHAT_MODELS)` aur `CreateWorkspaceInput['defaultModel']` exact `"gpt-4o-mini" | "gpt-4o"` ban jata hai!

2. **`.partial()` (`updateWorkspaceSchema` par):**
   - `createWorkspaceSchema` mein `title` required hai.
   - Lekin update karte waqt user sirf `icon` ya sirf `description` bhi bhej sakta hai (zaroori nahi ki `title` bhi bheje).
   - `.partial()` saare fields ko automatically `.optional()` bana deta hai.

3. **`.refine(...)` (`updateWorkspaceSchema` par):**
   ```ts
   .refine(
     (data) => Object.keys(data).length > 0,
     { message: "At least one field is required" }
   )
   ```
   - Agar saare fields optional ho gaye, toh user khali `{}` bhi bhej sakta tha!
   - `.refine(...)` check karta hai ki kam se kam 1 field toh bheja gaya ho (`Object.keys(data).length > 0`), warna `"At least one field is required"` error aayega.
   - Note: `.refine()` sirf runtime validation rule add karta hai; final output type `UpdateWorkspaceInput` par koi farq nahi padta.

---

### Real Project Example (Controller / Service mein kaise use hoga?)

```ts
import {
  createWorkspaceSchema,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
} from "../validators/workspace.validators";

// 1. Service function mein parameter type karne ke liye:
async function createWorkspaceService(userId: string, input: CreateWorkspaceInput) {
  // Yahan VS Code aapko autocomplete dega:
  // input.title       -> string
  // input.description -> string | undefined
  // input.defaultModel -> "gpt-4o-mini" | "gpt-4o" | undefined
  return db.insert(workspaces).values({
    userId,
    title: input.title,
    description: input.description,
    icon: input.icon,
    defaultModel: input.defaultModel,
  });
}

// 2. Controller mein Zod parse karne ke baad:
const parsedData: CreateWorkspaceInput = createWorkspaceSchema.parse(req.body);
await createWorkspaceService(userId, parsedData);
```

**Fayda:**
- **Runtime par** `createWorkspaceSchema.parse(req.body)` galat data ko rokta hai.
- **Code likhte waqt (Compile-time)** `CreateWorkspaceInput` aapko VS Code mein autocomplete aur type safety deta hai — aur dono hamesha 100% sync mein rehte hain!

---

## 3. Zod `.partial()` aur `.refine()` (`updateWorkspaceSchema`)

```ts
export const updateWorkspaceSchema = createWorkspaceSchema.partial().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field is required" },
);
```

### Ye code kya karta hai? (Simple 1-line matlab)
Yeh `createWorkspaceSchema` ke saare fields ko **optional** banata hai (taaki update karte waqt user sirf wahi field bheje jo change karna hai), **lekin** ek shart lagata hai ki **bilkul khali `{}` bhi accept nahi hoga — kam se kam 1 field bhejna zaroori hai!**

---

### Isko 2 parts mein tod kar samjho:

#### Part 1: `createWorkspaceSchema.partial()`
`createWorkspaceSchema` mein `title` **required** tha:
- `title`: required (`string`)
- `description`: optional
- `icon`: optional
- `defaultModel`: optional

Lekin jab user **PATCH / PUT (Update)** request bhejta hai, toh ho sakta hai woh sirf workspace ka `icon` badalna chahe (`{ "icon": "📚" }`), aur `title` na bheje.
Agar hum `createWorkspaceSchema` use karte toh error aata: `"Title is required"`.

Isliye `.partial()` lagaya — `.partial()` bolta hai:
> *"Is object ke jitne bhi fields hain, sabko `.optional()` bana do!"*

Ab inme se koi bhi valid hai:
- `{ "title": "Naya Naam" }` ✅
- `{ "icon": "🚀" }` ✅
- `{ "description": "Notes", "defaultModel": "gpt-4o" }` ✅
- `{}` ✅ *(Yahan dikkat aa gayi! `.partial()` ki wajah se khali object `{}` bhi valid ho gaya!)*

---

#### Part 2: `.refine((data) => Object.keys(data).length > 0, { message: "At least one field is required" })`

Khali `{}` ko rokne ke liye `.refine(...)` lagaya gaya hai. `.refine()` Zod mein **custom rule (apni khud ki condition)** likhne ke liye hota hai.

Iske 2 arguments hain:
1. **Condition function:** `(data) => Object.keys(data).length > 0`
   - `data`: Zod ke dwara parse kiya hua object (jisme sirf valid fields bache hain).
   - `Object.keys(data)`: us object ke saare key names ka array nikaalta hai.
     - Agar `data` = `{ icon: "🔥" }`, toh `Object.keys(data)` = `["icon"]` -> `.length` = `1` (`1 > 0` -> `true` ✅).
     - Agar `data` = `{}`, toh `Object.keys(data)` = `[]` -> `.length` = `0` (`0 > 0` -> `false` ❌).
     - Agar user ne galti se koi faltu field bheja `{ randomKey: 123 }`, toh Zod `randomKey` ko hata kar `data` ko `{}` bana dega -> `.length` = `0` (`false` ❌).
2. **Error message:** `{ message: "At least one field is required" }`
   - Jab condition `false` return karegi, tab Zod isi message ke saath validation error fekega.

---

### Examples se dekho (Kaun pass hoga, kaun fail):

| User ne `req.body` mein bheja | `.partial()` ke baad `data` | `Object.keys(data).length > 0` | Result |
| :--- | :--- | :--- | :--- |
| `{ "title": "Study" }` | `{ title: "Study" }` | `1 > 0` -> `true` | ✅ Pass |
| `{ "icon": "📘", "defaultModel": "gpt-4o" }` | `{ icon: "📘", defaultModel: "gpt-4o" }` | `2 > 0` -> `true` | ✅ Pass |
| `{ "title": "" }` | `min(1)` pehle hi fail ho jayega | — | ❌ Fail (`title` empty nahi ho sakta) |
| `{}` | `{}` | `0 > 0` -> `false` | ❌ Fail (`"At least one field is required"`) |
| `{ "faltu": "abc" }` | `{}` (Zod unknown key strip kar deta hai) | `0 > 0` -> `false` | ❌ Fail (`"At least one field is required"`) |

---

### Chhota Edge Case (Bonus tip)
Kabhi-kabhi frontend se `{ title: undefined }` aa jaye toh `Object.keys({ title: undefined })` ki length `1` hoti hai (kyunki key present hai, bhale value `undefined` ho). Agar usse bhi rokna ho toh check aisa likha ja sakta hai:
```ts
(data) => Object.values(data).some((v) => v !== undefined)
```
Normal JSON requests (jahan `undefined` JSON mein hota hi nahi) ke liye `Object.keys(data).length > 0` bilkul sahi kaam karta hai!

---

## 4. Prisma `workspaceSelect` & `satisfies Prisma.WorkspaceSelect` (`server/src/repository/workspace.repository.ts`)

```ts
export const workspaceSelect = {
  id: true,
  title: true,
  description: true,
  icon: true,
  defaultModel: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.WorkspaceSelect;

export type WorkspaceRecord = Prisma.WorkspaceGetPayload<{
  select: typeof workspaceSelect;
}>;
```

### Ye code kis kaam ka hai? (Simple 1-line matlab)
Yeh Prisma ko batata hai ki **database se Workspace ka sirf kaun-kaun sa column nikaalna hai** (jaise SQL mein `SELECT *` ki jagah specific columns lena), aur saath mein TypeScript ko exact return type bhi bata deta hai.

---

### Iske 3 bade fayde (Kyun banaya gaya hai?):

#### 1. Har query mein baar-baar same fields nahi likhne padte (DRY - Reusability)
Aapke `workspace.repository.ts` mein 4 alag functions (`findWorkspacesByUserId`, `findWorkspaceByIdAndUserId`, `createWorkspaceRecord`, `updateWorkspaceRecord`) hain. Sab ko wahi same 7 fields return karne hain:

```ts
// ❌ Bina workspaceSelect ke — har function mein 8 lines repeat karni padti
prisma.workspace.findMany({
  where: { userId },
  select: { id: true, title: true, description: true, icon: true, defaultModel: true, createdAt: true, updatedAt: true },
});

// ✅ workspaceSelect ke saath — clean aur ek jagah change karo, sab jagah update!
prisma.workspace.findMany({
  where: { userId },
  select: workspaceSelect,
});
```

#### 2. Unwanted / Internal fields bahar nahi jaate (Security + Clean Response)
Notice karo: is list mein `userId` (ya future mein koi secret/internal column) **nahi** hai.
- Database se sirf wahi columns aayenge jinke aage `true` likha hai (`id`, `title`, `description`, `icon`, `defaultModel`, `createdAt`, `updatedAt`).
- `userId` DB se fetch hi nahi hoga, toh galti se bhi API response mein leak hone ka chance khatam, aur query bhi fast rehti hai.

#### 3. Return Type automatically ban jata hai (`WorkspaceRecord`)
Uske turant neeche line dekho:
```ts
export type WorkspaceRecord = Prisma.WorkspaceGetPayload<{
  select: typeof workspaceSelect;
}>;
```
Yeh bilkul Zod ke `z.infer` jaisa hai! Prisma khud dekh leta hai ki `workspaceSelect` mein kya-kya `true` hai, aur `WorkspaceRecord` ka type auto-generate kar deta hai (jisme `userId` nahi hoga, sirf wahi 7 fields honge).

---

### `satisfies Prisma.WorkspaceSelect` kyu likha? (`:` kyu nahi lagaya?)

Yeh TypeScript ka ek bahut smart feature hai! Dono ka farq dekho:

#### Agar aap `: Prisma.WorkspaceSelect` lagate (❌ Problem):
```ts
export const workspaceSelect: Prisma.WorkspaceSelect = {
  id: true,
  title: true,
  ...
};
```
- Yahan TypeScript bhool jata hai ki `id: true` hai ya `false` — woh poore object ka type generic `Prisma.WorkspaceSelect` maan leta hai (jisme har field `boolean | undefined` ho sakta hai).
- Iska nuksan: Neeche `WorkspaceRecord = Prisma.WorkspaceGetPayload<{ select: typeof workspaceSelect }>` **sahi exact fields guess nahi kar payega!**

#### Jab aap `satisfies Prisma.WorkspaceSelect` lagate ho (✅ Sahi tareeka):
```ts
export const workspaceSelect = {
  id: true,
  title: true,
  ...
} satisfies Prisma.WorkspaceSelect;
```
Yeh **ek saath 2 kaam** karta hai:
1. **Galti pakadta hai (Type Check):** Agar aapne galti se `tittle: true` (galat spelling) likh diya jo Prisma schema mein hai hi nahi, toh TypeScript turant laal error dikha dega!
2. **Exact value yaad rakhta hai (Inference):** TypeScript ko pata rehta hai ki `id` exact `true` hai, `title` exact `true` hai, aur `userId` included nahi hai — isliye `WorkspaceRecord` 100% accurate banta hai!

---

### Real Example (Database Query -> Output):

```ts
const workspace = await findWorkspaceByIdAndUserId("ws_123", "user_1");
```

Behind the scenes Postgres mein kuch aisi SQL query chalti hai:
```sql
SELECT id, title, description, icon, default_model, created_at, updated_at
FROM workspace
WHERE id = 'ws_123' AND user_id = 'user_1'
LIMIT 1;
```

Aur TypeScript mein `workspace` ka type automatically `WorkspaceRecord | null` hota hai:
```ts
// workspace = {
//   id: "ws_123",
//   title: "DSA Notes",
//   description: "...",
//   icon: "📘",
//   defaultModel: "gpt-4o-mini",
//   createdAt: Date,
//   updatedAt: Date
// }
// (Notice: workspace.userId yahan exist hi nahi karta — TypeScript error dega agar access kiya!)
```
