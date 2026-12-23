<div align="center">

<img src="docs/logo.svg" width="84" alt="">

# Halfsies

**Plan your dorm room in 3D with your roommate.<br>Type what you want and watch it show up.**

[**Try it**](https://ashley-clay.github.io/halfsies/) &nbsp;&nbsp; [Add your school](CONTRIBUTING.md#add-your-school) &nbsp;&nbsp; [Report a problem](https://github.com/ashley-clay/halfsies/issues/new/choose)

[![Tests](https://github.com/ashley-clay/halfsies/actions/workflows/site.yml/badge.svg)](https://github.com/ashley-clay/halfsies/actions/workflows/site.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-2a9db0)](LICENSE)
[![Contributions welcome](https://img.shields.io/badge/contributions-welcome-ff6a3d)](CONTRIBUTING.md)

<img src="docs/demo.gif" width="900" alt="Typing 'pink rug and a bean bag' into Halfsies. Both drop into a 3D dorm room. Then a lamp, a fridge and string lights appear, the beds loft, and it turns to night.">

</div>

Two people, one small room, and nobody knows if the futon fits. Halfsies lets you find out before you buy it. It starts with Vanderbilt's first-year houses, and you can add your school.

## What you can do

| | |
|---|---|
| **Just say it.** Type "lamp by my bed" or "loft our beds" and it happens in the room. | **See if it fits.** Every piece is drawn to size, so you can see what's too big. |
| **Paste a store link.** The product goes in the room and on your list. | **Walk around inside.** Tour the room by day, or at night with the lamps on. |
| **Split it fairly.** Track who's buying what and who owes who. | **Skip the banned stuff.** Items Vanderbilt doesn't allow are flagged, with the source. |

<table>
<tr>
<td width="50%"><img src="docs/night.png" alt="A 3D dorm room at night, lit by a floor lamp and string lights"></td>
<td width="50%"><img src="docs/walk.png" alt="Standing inside the same room, looking at the window between two lofted beds"></td>
</tr>
<tr>
<td align="center">Make it night</td>
<td align="center">Walk in</td>
</tr>
</table>

## Run it yourself

There's nothing to install or build.

```bash
git clone https://github.com/ashley-clay/halfsies.git
cd halfsies
python3 -m http.server
```

Open http://localhost:8000. To run the tests, use `node --test` (Node 22).

## Good to know

- **Your room stays in your browser.** There are no accounts. To share it, send your roommate a link that holds a copy. Live editing together isn't in this version yet.
- **A pasted link can't always give a size.** If the size isn't in the link, type it in.
- **Room shapes are estimates.** Vanderbilt lists square feet, not length and width, so rooms are drawn at the small end. Door and closet spots and ceiling heights are guesses. Measure before you buy something big.

## Help build it

You don't need to be an expert. Good places to start:

- [Add your school](CONTRIBUTING.md#add-your-school)
- [Add a piece of furniture](CONTRIBUTING.md#add-furniture)
- [Pick a good first issue](https://github.com/ashley-clay/halfsies/labels/good%20first%20issue)

If Halfsies helped you, a star helps other roommates find it.

---

Made by [Ashley Clay](https://github.com/ashley-clay). [MIT license](LICENSE). 3D by [three.js](https://threejs.org). Halfsies isn't run by or connected to Vanderbilt or any store.
