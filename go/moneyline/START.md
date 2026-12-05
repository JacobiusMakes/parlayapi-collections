# Compare two basketball moneyline prices

Extract this archive and open a terminal in the extracted directory. The program runs locally. It reads no credentials and makes no API requests.

On Windows, run this in PowerShell.

```powershell
.\moneyline.exe --prices +105 -125
```

On macOS or Linux, run this in Terminal.

```sh
./moneyline --prices +105 -125
```

The two prices imply 48.78% and 55.56%, for a total of 104.34%. The 4.34 percentage points above 100% are the overround. Use both outcomes from the same bookmaker, market and observation. This calculation measures the quoted margin. A game with a draw as a third possible outcome needs a three-way calculation.

Try `--prices +125 -125` to see the total move to 100%. Run the program without arguments for the fictional Comets–Owls board, or pass the path of a privately saved ParlayAPI NBA preview JSON file. The saved-board reader identifies the two teams by name and leaves incomplete pairs unpriced.

[See the source and run it in the Go Playground](https://github.com/JacobiusMakes/parlayapi-collections/tree/main/go/moneyline). For a project using account-backed data, [check the route costs](https://parlay-api.com/v1/meta/credit-costs) and [get a ParlayAPI key](https://parlay-api.com/signup?utm_source=github&utm_medium=developer_example&utm_campaign=go_moneyline_reader&utm_content=native_cli).
