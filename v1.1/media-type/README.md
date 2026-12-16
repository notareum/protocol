# `.nota` Media Type Definitions

Non-normative files that teach servers and operating systems to recognize `application/vnd.notareum.nota`. The rules for labelling and accepting files are in [01, Media Type](../01-nota-format.md#media-type).

| File | Use |
|---|---|
| [`iana-registration.md`](iana-registration.md) | The application to register the type with IANA |
| [`notareum-nota.xml`](notareum-nota.xml) | Linux desktops and other systems that use shared-mime-info |
| [`nota.magic`](nota.magic) | `file(1)` and libmagic |
| [`nota-uti.plist`](nota-uti.plist) | macOS and iOS apps |

Try any of them on the files in [`examples/`](../examples/).

## Web servers

Apache and LiteSpeed, in the server configuration or an `.htaccess` file:

```apache
AddType application/vnd.notareum.nota .nota
```

nginx, inside a `server` block:

```nginx
location ~ \.nota$ {
    types { }
    default_type application/vnd.notareum.nota;
}
```

Do not add a `types` block with only this entry to the `server` block itself. nginx would use it in place of the whole inherited list, and every other file would lose its type.

## Linux

```bash
xdg-mime install --mode user notareum-nota.xml
```

## `file(1)`

```bash
file --mime-type -m nota.magic ../examples/address-registered.nota
```

## macOS and iOS

The system learns a type from the apps that declare it. Merge the keys of `nota-uti.plist` into the app's `Info.plist`.

`UTExportedTypeDeclarations` and the handler rank `Owner` are for apps published by Notareum, which own the type. Any other app that opens `.nota` files declares the same dictionary under `UTImportedTypeDeclarations` and uses the rank `Alternate`.

## Windows

For the current user:

```bat
reg add "HKCU\Software\Classes\.nota" /v "Content Type" /d "application/vnd.notareum.nota" /f
reg add "HKCU\Software\Classes\MIME\Database\Content Type\application/vnd.notareum.nota" /v "Extension" /d ".nota" /f
```

This records the type only. An application that opens `.nota` files registers itself as the handler in its installer.
