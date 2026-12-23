# Help build Halfsies

Thanks for being here. First-timers are welcome, and small changes count.

## Make a change

1. Fork the project and make a branch.
2. Run it with `python3 -m http.server`, then open http://localhost:8000.
3. Make your change and run `node --test`.
4. Open a pull request. Add a screenshot if it changes how something looks.

## Where things are

| File | What it does |
|---|---|
| `js/data.js` | Schools, rooms, rules, furniture sizes, color looks |
| `js/logic.js` | Fitting, checking, splitting costs, understanding what people type. No browser code, so it's easy to test |
| `js/scene.js` | The 3D room, lights and furniture models |
| `js/store.js` | Saving |
| `js/app.js` | Buttons, chat and panels |

## Add your school

Not a coder? [Open a school request](https://github.com/ashley-clay/halfsies/issues/new?template=school.yml) with the links and someone can add it for you.

In `js/data.js`, add an entry to `SCHOOLS`, using Vanderbilt's as the pattern. You need:

- Room sizes for each hall
- Bed, desk and dresser sizes
- What's banned, and the fridge and microwave limits

**Link every number to an official school page in your pull request.** If the school doesn't publish something, say it's a guess in the hall's `note`.

## Add furniture

1. Add its name and size in inches to `TYPES` in `js/data.js`.
2. Draw it in `js/scene.js`. Copy one that looks similar.
3. Teach the chat its nicknames in `WORDS` in `js/logic.js`.
4. Add a test in `test/logic.test.js` for typing its name.

## Keep it simple

- No build step, no accounts and no tracking
- Plain words on every button
- It has to work on a phone
