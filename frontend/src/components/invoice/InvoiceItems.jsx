import { Plus, Trash2 } from "lucide-react";

import {
  calculateItem,
  formatCurrency,
} from "../../utils/calculations";

export function createEmptyItem() {
  return {
    id: crypto.randomUUID(),
    description: "",
    hsn: "",
    quantity: 1,
    rate: "",
    unit: "Nos",
    discount: 0,
    gstRate: 18,
  };
}

const inputClass =
  "w-full min-w-[75px] h-10 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm outline-none focus:border-blue-500";

export default function InvoiceItems({
  items,
  setItems,
}) {

  const addItem = () => {
    setItems((previous) => [
      ...previous,
      createEmptyItem(),
    ]);
  };

  const updateItem = (id, field, value) => {
    setItems((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, [field]: value }
          : item
      )
    );
  };

  const removeItem = (id) => {
    setItems((previous) =>
      previous.length > 1
        ? previous.filter((item) => item.id !== id)
        : previous
    );
  };

  return (
    <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">

      {/* SECTION HEADING */}

      <div className="mb-5">

        <h2 className="text-lg font-semibold">
          Invoice Items
        </h2>

      </div>

      {/* INVOICE ITEMS TABLE */}

      <div className="overflow-x-auto">

        <table className="w-full min-w-[1050px] text-left">

          <thead className="bg-slate-50 dark:bg-slate-800">

            <tr>

              {[
                "Sl.",
                "Description",
                "HSN/SAC",
                "Quantity",
                "Rate",
                "Unit",
                "Disc %",
                "GST %",
                "Amount",
                "Action",
              ].map((heading) => (
                <th
                  key={heading}
                  className="p-3 text-xs font-medium whitespace-nowrap"
                >
                  {heading}
                </th>
              ))}

            </tr>

          </thead>

          <tbody>

            {items.map((item, index) => {

              const result = calculateItem(item);

              return (
                <tr
                  key={item.id}
                  className="border-b border-slate-100 dark:border-slate-800"
                >

                  {/* SERIAL NUMBER */}

                  <td className="p-2 text-sm">
                    {index + 1}
                  </td>

                  {/* DESCRIPTION */}

                  <td className="p-2 min-w-[200px]">

                    <input
                      required
                      value={item.description}
                      placeholder="Product description"
                      className={inputClass}
                      onChange={(e) =>
                        updateItem(
                          item.id,
                          "description",
                          e.target.value
                        )
                      }
                    />

                  </td>

                  {/* HSN/SAC */}

                  <td className="p-2">

                    <input
                      value={item.hsn}
                      placeholder="HSN"
                      className={inputClass}
                      onChange={(e) =>
                        updateItem(
                          item.id,
                          "hsn",
                          e.target.value
                        )
                      }
                    />

                  </td>

                  {/* QUANTITY */}

                  <td className="p-2">

                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      required
                      value={item.quantity}
                      className={inputClass}
                      onChange={(e) =>
                        updateItem(
                          item.id,
                          "quantity",
                          e.target.value
                        )
                      }
                    />

                  </td>

                  {/* RATE */}

                  <td className="p-2">

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={item.rate}
                      placeholder="0.00"
                      className={inputClass}
                      onChange={(e) =>
                        updateItem(
                          item.id,
                          "rate",
                          e.target.value
                        )
                      }
                    />

                  </td>

                  {/* UNIT */}

                  <td className="p-2">

                    <select
                      value={item.unit}
                      className={inputClass}
                      onChange={(e) =>
                        updateItem(
                          item.id,
                          "unit",
                          e.target.value
                        )
                      }
                    >
                      <option>Nos</option>
                      <option>Pcs</option>
                      <option>Kg</option>
                      <option>Meter</option>
                      <option>Set</option>
                      <option>Box</option>
                      <option>Hours</option>
                      <option>Job</option>
                    </select>

                  </td>

                  {/* DISCOUNT */}

                  <td className="p-2">

                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={item.discount}
                      className={inputClass}
                      onChange={(e) =>
                        updateItem(
                          item.id,
                          "discount",
                          e.target.value
                        )
                      }
                    />

                  </td>

                  {/* GST RATE */}

                  <td className="p-2">

                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      required
                      value={item.gstRate}
                      className={inputClass}
                      onChange={(e) =>
                        updateItem(
                          item.id,
                          "gstRate",
                          e.target.value
                        )
                      }
                    />

                  </td>

                  {/* AMOUNT */}

                  <td className="p-2 text-sm font-semibold whitespace-nowrap">

                    {formatCurrency(
                      result.taxableAmount
                    )}

                  </td>

                  {/* REMOVE ITEM */}

                  <td className="p-2">

                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() =>
                        removeItem(item.id)
                      }
                      className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-30"
                      aria-label="Remove item"
                    >
                      <Trash2 size={17} />
                    </button>

                  </td>

                </tr>
              );
            })}

          </tbody>

        </table>

      </div>

      {/* ADD ITEM BUTTON - BOTTOM LEFT */}

      <div className="flex justify-start mt-4">

        <button
          type="button"
          onClick={addItem}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm transition-colors"
        >

          <Plus size={17} />

          Add Item

        </button>

      </div>

    </section>
  );
}