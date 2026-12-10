# Images

To generate images you need to install imagemagick:

`sudo apt install imagemagick`

# Building

Install Bun and `zip`, then build from the repository root.

```sh
bun install --frozen-lockfile
bun run build
```

The build produces `chrome.zip` and `firefox.zip`. For Chrome, extract the ZIP
and load the `dist` directory as an unpacked extension. For Firefox, open
`about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and
select `firefox.zip`.

The **Build extension** workflow makes both files available under **Artifacts**.
