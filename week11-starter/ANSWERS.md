# Week 11 Answers

## 1. `findMany` and `count` in one transaction
Running `findMany` and `count` inside a single `$transaction` ensures both queries read a consistent view of the database. Without it, a concurrent insert or delete between the two calls can make `total` disagree with `items` (for example, showing a total count that no longer matches the page or returning overlapping/missing rows).

## 2. `sort=passwordHash` without `@IsIn`
Without `@IsIn(SORT_FIELDS)` validating `sort`, a client could pass an arbitrary column name like `passwordHash` into `orderBy`. That can either trigger a database/Prisma error or leak information about sensitive fields through ordering behavior and error responses.

## 3. File type checks: name, `Content-Type`, and magic bytes
Clients can easily fake both the file extension/name and the `Content-Type` header on a multipart upload. Our API trusts the first bytes (magic numbers) via `ParseFilePipeBuilder` because they reflect the actual binary format rather than client-supplied metadata.

## 4. Why the request logger skips bodies and `Authorization`
Request bodies and `Authorization` headers routinely contain passwords, bearer tokens, session cookies, or personal data. Leaving them out of logs prevents credential leaks and reduces exposure if log files are read, shipped, or retained.

## 5. 300 ms search debounce and ignoring out-of-date answers
Waiting 300 ms before querying avoids firing a request on every keystroke, reducing load on the API and database. Tracking the latest request in the store prevents a slow earlier response from arriving late and overwriting results from a newer search.