// These tests mock the Mongoose models directly instead of running
// against a real MongoDB. This project doesn't use mongodb-memory-
// server (the more typical choice) because it needs to download a
// real mongod binary from the network, which isn't available in every
// dev/CI environment — mocking the models keeps `npm test` fast and
// runnable anywhere with zero setup. If your environment DOES have
// full internet access, swapping to mongodb-memory-server for these
// integration tests is a reasonable upgrade and would catch a class of
// bugs this approach can't (actual Mongoose schema validation, real
// query behavior, etc.).
//
// The trick that makes this possible under ESM: `Document`, `User`,
// etc. are Mongoose Model objects — imported bindings to those objects
// are read-only, but the objects' own properties (their static methods
// like .create, .findOne) are perfectly mutable. Reassigning
// `Document.findOne = async (...) => {...}` mutates the shared object,
// which every other file that imported Document sees too.

import mongoose from "mongoose";

export function toId() {
  return new mongoose.Types.ObjectId();
}

// A chainable mock for Mongoose's Query object (the thing .find()
// returns), supporting the .sort()/.select() chains this codebase
// actually uses, resolved via .then() so `await Model.find(...)` works.
export function mockQuery(getArray) {
  let result = null;
  const q = {
    sort(spec) {
      result = result || getArray();
      const [key, dir] = Object.entries(spec)[0];
      result = [...result].sort((a, b) => (a[key] > b[key] ? 1 : -1) * (dir === -1 ? -1 : 1));
      return q;
    },
    select(fields) {
      result = result || getArray();
      const keys = fields.replace(/^\+/, "").split(" ");
      result = result.map((r) => {
        const o = { id: r.id };
        keys.forEach((k) => (o[k] = r[k]));
        return o;
      });
      return q;
    },
    then(resolve, reject) {
      Promise.resolve(result || getArray()).then(resolve, reject);
    },
  };
  return q;
}

// Runs an asyncHandler-wrapped Express controller and waits for it to
// actually settle (res.json() or next(err)), returning a uniform
// { statusCode, body, error } result either way.
export function runHandler(handler, req) {
  return new Promise((resolve) => {
    let statusCode = 200;
    const res = {
      status(c) {
        statusCode = c;
        return this;
      },
      json(b) {
        resolve({ statusCode, body: b, error: null });
        return this;
      },
    };
    const next = (err) => {
      if (err) resolve({ statusCode: err.statusCode, body: null, error: err });
    };
    handler(req, res, next);
  });
}

// The real User model strips passwordHash via a schema-level toJSON
// transform (see models/User.js) — that only fires when Express calls
// res.json() on an actual hydrated Mongoose document. A plain mock
// object wouldn't replicate that, which would make "passwordHash never
// reaches the client" untestable here — so we attach the same toJSON
// behavior to the mock objects, keeping that security property real
// and testable even without a live Mongoose document.
function withUserToJSON(user) {
  user.toJSON = function () {
    const { passwordHash, _id, ...rest } = this;
    return { ...rest, id: this.id };
  };
  return user;
}

export function installUserMock(User, store) {
  User.create = async (data) => {
    const _id = toId();
    const user = withUserToJSON({
      _id,
      id: _id.toString(),
      email: data.email.toLowerCase(),
      passwordHash: data.passwordHash,
      createdAt: new Date(),
    });
    store.set(user.id, user);
    return user;
  };
  // login uses .select("+passwordHash"); everywhere else awaits the
  // query directly, so this needs to support both.
  User.findOne = (query) => {
    const email = query.email;
    const user = [...store.values()].find((u) => u.email === email) || null;
    return { select: async () => user, then: (resolve) => resolve(user) };
  };
  User.findById = async (id) => store.get(String(id)) || null;
}

export function installDocumentMock(Document, store) {
  Document.create = async (data) => {
    const _id = toId();
    const doc = {
      _id,
      id: _id.toString(),
      ...data,
      pageCount: data.pageCount || 0,
      status: data.status || "processing",
      createdAt: new Date(),
    };
    store.set(doc.id, doc);
    return doc;
  };
  Document.findOne = async ({ _id, userId }) => {
    const doc = store.get(String(_id));
    if (!doc || String(doc.userId) !== String(userId)) return null;
    return doc;
  };
  Document.find = (query) =>
    mockQuery(() => [...store.values()].filter((d) => String(d.userId) === String(query.userId)));
  Document.findByIdAndUpdate = async (id, update) => {
    const doc = store.get(String(id));
    if (!doc) return null;
    Object.assign(doc, update);
    return doc;
  };
  Document.deleteOne = async ({ _id }) => {
    const existed = store.delete(String(_id));
    return { deletedCount: existed ? 1 : 0 };
  };
}

export function installDocumentPageMock(DocumentPage, store) {
  DocumentPage.insertMany = async (rows) => {
    const created = rows.map((r) => ({ _id: toId(), ...r }));
    created.forEach((r) => (r.id = r._id.toString()));
    store.push(...created);
    return created;
  };
  DocumentPage.find = (query) =>
    mockQuery(() => store.filter((p) => String(p.documentId) === String(query.documentId)));
  DocumentPage.deleteMany = async ({ documentId }) => {
    const before = store.length;
    for (let i = store.length - 1; i >= 0; i--) {
      if (String(store[i].documentId) === String(documentId)) store.splice(i, 1);
    }
    return { deletedCount: before - store.length };
  };
}

export function installChunkMock(Chunk, store) {
  Chunk.insertMany = async (rows) => {
    const created = rows.map((r) => ({ _id: toId(), ...r }));
    store.push(...created);
    return created;
  };
  Chunk.aggregate = async (pipeline) => {
    const stage = pipeline[0].$vectorSearch;
    return store
      .filter(
        (c) =>
          String(c.documentId) === String(stage.filter.documentId) &&
          String(c.userId) === String(stage.filter.userId)
      )
      .map((c) => ({ page: c.page, text: c.text, score: 0.9 }));
  };
  Chunk.deleteMany = async ({ documentId }) => {
    const before = store.length;
    for (let i = store.length - 1; i >= 0; i--) {
      if (String(store[i].documentId) === String(documentId)) store.splice(i, 1);
    }
    return { deletedCount: before - store.length };
  };
}

export function installMessageMock(Message, store) {
  Message.create = async (data) => {
    const doc = { _id: toId(), ...data, createdAt: new Date() };
    doc.id = doc._id.toString();
    store.push(doc);
    return doc;
  };
  Message.find = (query) =>
    mockQuery(() => store.filter((m) => String(m.documentId) === String(query.documentId)));
  Message.deleteMany = async ({ documentId }) => {
    const before = store.length;
    for (let i = store.length - 1; i >= 0; i--) {
      if (String(store[i].documentId) === String(documentId)) store.splice(i, 1);
    }
    return { deletedCount: before - store.length };
  };
}
