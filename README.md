# MiniMax H3 prompt helpers for ComfyUI

A prompt box that helps you write prompts in the official MiniMax H3 format.

## Install

Copy this folder into `ComfyUI/custom_nodes/` and restart ComfyUI.
Add the nodes from the **MiniMax H3** category:

- **MiniMax H3 Prompt (@)**: the prompt box. Connect its text to the H3 node's `prompt`.
- **MiniMax H3 References**: shows which picture is `<Picture 1>`, `<Picture 2>` and so on.

## How to use it

**Type `@`** to open the menu: sections, characters, shots, camera moves, styles and more.

![The @ menu](docs/at-menu.png)

**Press Tab** to get the next piece in gray. Press Tab again to write it.

![Tab shows the next shot](docs/tab-next.png)

**Press Tab after a few letters** to see the choices that fit.

![Tab after "the camera pa"](docs/tab-list.png)

**Click a word** to swap it for another one.

![Clicking a camera move](docs/click.png)

## Keys

| Key | Does |
|---|---|
| `@` | opens the menu |
| Tab | shows the next piece, opens choices, or goes to the next `…` |
| Shift+Tab | goes back to the previous `…` |
| Ctrl+. | fixes the problem under the caret |
| Esc | closes the menu |

For more detail, see [GUIDE.md](GUIDE.md).
