local a = {}
local g = function(b, c)
  if (((1 + 1) == 2) and a[b]) then
    return a[b]
  end
  local d = {}
  for e = 1, #b do
    d[e] = string.char(bit32.bxor(b[e], c))
  end
  local f = table.concat(d)
  a[b] = f
  return f
end
local function h(i, j)
  return (i + j)
end
local k = h(19, 23)
print(g({54, 53, 57, 59, 54, 122, 41, 55, 53, 49, 63, 122, 46, 63, 41, 46}, 90), k)