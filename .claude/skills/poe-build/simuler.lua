package.path = "../runtime/lua/?.lua;../runtime/lua/?/init.lua;" .. package.path
package.cpath = "../runtime/?.dll;" .. package.cpath
local json = require("dkjson")

local function readFile(name)
	local file = assert(io.open(name, "rb"))
	local text = file:read("*a")
	file:close()
	return text
end

local function finish(result)
	local file = assert(io.open(RESULT, "wb"))
	file:write(json.encode(result))
	file:close()
end

local request = json.decode(readFile(REQUEST), 1, false)
dofile("HeadlessWrapper.lua")

local STATS = { "TotalDPS", "CombinedDPS", "FullDPS", "Speed", "AverageDamage", "CritChance", "CritMultiplier", "Str", "ReqStr", "Dex", "ReqDex", "Int", "ReqInt", "TotalEHP", "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken", "Life", "Mana", "Spirit", "SpiritUnreserved", "Armour", "Evasion", "EnergyShield", "Ward", "DeflectChance", "EffectiveBlockChance", "FireResist", "ColdResist", "LightningResist", "ChaosResist", "FireResistOverCap", "ColdResistOverCap", "LightningResistOverCap", "ChaosResistOverCap", "EffectiveMovementSpeedMod" }

local function readStats(output)
	local stats = {}
	for _, name in ipairs(STATS) do
		local value = output[name]
		if type(value) == "number" and value == value and math.abs(value) ~= math.huge then stats[name] = value end
	end
	if output.Minion and type(output.Minion.TotalDPS) == "number" then stats.MinionDPS = output.Minion.TotalDPS end
	return stats
end

local function fail(...)
	error({ message = string.format(...) }, 0)
end

local function findGroup(name)
	for index, group in ipairs(build.skillsTab.socketGroupList) do
		local gem = group.gemList[1]
		if gem and group.enabled and gem.nameSpec:lower() == name:lower() then return group, index end
	end
	fail("Skill absent du build : %s", name)
end

local function recalculate()
	wipeGlobalCache()
	build.buildFlag = true
	runCallback("OnFrame")
end

local function changeConfig(config)
	for name, value in pairs(config) do
		if not build.configTab.varControls[name] then
			local close = {}
			for known in pairs(build.configTab.varControls) do
				if known:lower():find(name:lower(), 1, true) then table.insert(close, known) end
			end
			fail("Condition inconnue : %s, proches : %s", name, table.concat(close, ", "))
		end
		build.configTab.input[name] = value
	end
	build.configTab:BuildModList()
end

local function load()
	loadBuildFromXML(request.xml, "simulation")
	local changed = false
	if request.set then
		build.itemsTab.activeItemSet.weaponSet = request.set
		changed = true
	end
	if request.principal then
		local _, index = findGroup(request.principal)
		build.mainSocketGroup = index
		changed = true
	end
	if request.config then
		changeConfig(request.config)
		changed = true
	end
	if changed then recalculate() end
end

local function findSlot(name)
	local slot = build.itemsTab.slots[name]
	if not slot then
		local names = {}
		for _, known in ipairs(build.itemsTab.orderedSlots) do
			if not known.slotName:match("Jewel Socket") and (not known.nodeId or build.spec.allocNodes[known.nodeId]) then table.insert(names, known.slotName) end
		end
		fail("Emplacement inconnu : %s, emplacements : %s", name, table.concat(names, ", "))
	end
	return slot
end

local function checkLines(item)
	for _, list in ipairs({ item.enchantModLines, item.runeModLines, item.implicitModLines, item.explicitModLines }) do
		for _, line in ipairs(list) do
			if #line.modList == 0 and line.extra then fail("Ligne non comprise par Path of Building : %s", line.line) end
		end
	end
end

local function equip(slot, item, name)
	item.id = nil
	build.itemsTab:AddItem(item, true)
	if not build.itemsTab:IsItemValidForSlot(item, name) then fail("%s ne va pas dans l'emplacement %s", item.baseName, name) end
	slot:SetSelItemId(item.id)
end

local function copyItem(slot, name)
	local current = build.itemsTab.items[slot.selItemId]
	if not current then fail("Aucun objet dans l'emplacement %s", name) end
	return new("Item"):Item(current:BuildRaw())
end

local function setRunes(item, runes)
	for _, rune in ipairs(runes) do
		if rune ~= "None" and not data.itemMods.Runes[rune] then fail("Rune inconnue : %s", rune) end
	end
	if #runes > item.itemSocketCount then fail("%d runes pour %d châsses", #runes, item.itemSocketCount) end
	item.runes = copyTable(runes)
	item:UpdateRunes()
	item:BuildAndParseRaw()
end

local function changeItem(change)
	local slot = findSlot(change.emplacement)
	if change.vide then return slot:SetSelItemId(0) end
	local item
	if change.objet then
		item = new("Item"):Item(change.objet)
		if not item.base then fail("Base non reconnue pour %s", change.emplacement) end
		if #item.runes > 0 then setRunes(item, item.runes) end
		checkLines(item)
	else
		item = copyItem(slot, change.emplacement)
	end
	if change.runes then setRunes(item, change.runes) end
	if change.enchantement then
		if not build.spec.tree.notableMap[change.enchantement:lower()] then fail("Notable inconnu : %s", change.enchantement) end
		for index = #item.enchantModLines, 1, -1 do
			if item.enchantModLines[index].line:match("^Allocates ") then table.remove(item.enchantModLines, index) end
		end
		table.insert(item.enchantModLines, { enchant = true, line = "Allocates " .. change.enchantement })
		item:BuildAndParseRaw()
	end
	equip(slot, item, change.emplacement)
end

local function changeSkill(change)
	local group = findGroup(change.skill)
	for _, name in ipairs(change.retirer or {}) do
		local found
		for index = 2, #group.gemList do
			if group.gemList[index].nameSpec:lower() == name:lower() then found = index end
		end
		if not found then fail("Support absent de %s : %s", change.skill, name) end
		table.remove(group.gemList, found)
	end
	for _, name in ipairs(change.ajouter or {}) do
		table.insert(group.gemList, { nameSpec = name, level = 1, quality = 0, enabled = true, enableGlobal1 = true, enableGlobal2 = true, count = 1, corruptLevel = 0, statSet = {}, statSetCalcs = {}, skillMinionSkillStatSetIndexLookup = {}, skillMinionSkillStatSetIndexLookupCalcs = {} })
	end
	group.gemList[1].level = change.niveau or group.gemList[1].level
	group.gemList[1].quality = change.qualite or group.gemList[1].quality
	if change.actif == false then group.enabled = false end
	if change.sets then
		for set = 1, 3 do group["set" .. set] = isValueInArray(change.sets, set) and true or false end
	end
	build.skillsTab:ProcessSocketGroup(group)
	for _, gem in ipairs(group.gemList) do
		if not gem.gemData and not gem.grantedEffect then fail("Gemme inconnue : %s", gem.nameSpec) end
	end
end

local function findNode(id)
	local node = build.spec.nodes[tonumber(id)]
	if not node then fail("Passif inconnu : %s", tostring(id)) end
	return node
end

local function changePassives(change, points)
	local spec = build.spec
	local before = {}
	for id in pairs(spec.allocNodes) do before[id] = true end
	for _, id in ipairs(change.retirer or {}) do
		local node = findNode(id)
		if before[id] then
			if node.alloc then spec:DeallocNode(node) end
		else
			fail("Passif non pris : %s", tostring(id))
		end
	end
	local set = change.set or 0
	for _, id in ipairs(change.ajouter or {}) do
		local node = findNode(id)
		if not node.alloc then
			spec.allocMode = set
			local path = spec:GetAllocationPath(node, set)
			if path then spec:AllocNode(node, path) end
			if not node.alloc then fail("Passif hors d'atteinte : %s", tostring(id)) end
		end
	end
	spec.allocMode = 0
	for id, attribute in pairs(change.attributs or {}) do
		local node = findNode(id)
		if not node.alloc or not node.isAttribute then fail("Pas un nœud d'attribut pris : %s", tostring(id)) end
		local index = spec:GetAttributeIndexForNodeId(node.id, attribute)
		if index == 0 then fail("Attribut inconnu : %s", attribute) end
		spec:SwitchAttributeNode(node.id, index)
	end
	spec:BuildAllDependsAndPaths()
	for id in pairs(spec.allocNodes) do
		if not before[id] then table.insert(points.ajoutes, id) end
	end
	for id in pairs(before) do
		if not spec.allocNodes[id] then table.insert(points.retires, id) end
	end
end

local function countPoints()
	local used, ascendancy, _, _, set1, set2, set3 = build.spec:CountAllocNodes()
	return { arbre = used, ascendance = ascendancy, set1 = set1, set2 = set2, set3 = set3 }
end

local function apply(change, points)
	if change.emplacement then return changeItem(change) end
	if change.skill then return changeSkill(change) end
	if change.passifs then return changePassives(change.passifs, points) end
	if change.config then return changeConfig(change.config) end
	if change.niveauPerso then
		build.characterLevel = change.niveauPerso
		build.configTab:BuildModList()
		return
	end
	fail("Changement inconnu : %s", json.encode(change))
end

local function simulate(variant)
	load()
	local points = { ajoutes = json.decode("[]"), retires = json.decode("[]") }
	local ok, err = xpcall(function()
		for _, change in ipairs(variant.changements) do apply(change, points) end
		if #variant.changements > 0 then recalculate() end
	end, function(err) return type(err) == "table" and err.message or debug.traceback(err) end)
	if not ok then return { nom = variant.nom, erreur = err } end
	points.total = countPoints()
	return { nom = variant.nom, apres = readStats(build.calcsTab.mainOutput), points = points }
end

local function gain(output, base)
	return { TotalDPS = (output.TotalDPS or 0) - (base.TotalDPS or 0), TotalEHP = (output.TotalEHP or 0) - (base.TotalEHP or 0), Life = (output.Life or 0) - (base.Life or 0) }
end

local function rankPassives(options)
	load()
	local calculate, base = build.calcsTab:GetMiscCalculator()
	local spec, set = build.spec, options.set or 0
	local take, drop = json.decode("[]"), json.decode("[]")
	for id, node in pairs(spec.nodes) do
		if not node.ascendancyName and node.type ~= "ClassStart" then
			if not node.alloc and (node.type == "Notable" or node.type == "Keystone") then
				local path = spec:GetAllocationPath(node, set)
				if path and #path <= (options.points or 5) then
					local nodes, ids = {}, {}
					for _, step in ipairs(path) do
						nodes[step] = true
						table.insert(ids, 1, step.id)
					end
					local entry = gain(calculate({ addNodes = nodes }), base)
					entry.nom, entry.id, entry.chemin = node.dn, id, ids
					table.insert(take, entry)
				end
			elseif node.alloc and (node.allocMode or 0) == set and #node.depends <= (options.points or 5) and node.type ~= "Socket" then
				local nodes, ids, free = {}, {}, true
				for _, step in ipairs(node.depends) do
					nodes[step] = true
					table.insert(ids, step.id)
					free = free and (step.type == "Normal" or step.type == "Notable") and not step.ascendancyName and step.isFreeAllocate == nil and not step.isMultipleChoiceOption and not step.isMultipleChoiceVariant
				end
				if free then
					local entry = gain(calculate({ removeNodes = nodes }), base)
					entry.nom, entry.id, entry.suite = node.dn, id, ids
					table.insert(drop, entry)
				end
			end
		end
	end
	return { prendre = take, retirer = drop, points = countPoints() }
end

local DAMAGE_TYPES = { "Physical", "Fire", "Cold", "Lightning", "Chaos" }

local function readDefenses()
	load()
	for name, slot in pairs(build.itemsTab.slots) do
		if name:match("^Charm") then slot:SetSelItemId(0) end
	end
	changeConfig({ enemyIsBoss = "Boss", enemyLevel = 82 })
	recalculate()
	local player = build.calcsTab.mainEnv.player
	local output, modDB = build.calcsTab.mainOutput, player.modDB
	local types, bossHit = {}, 0
	for _, name in ipairs(DAMAGE_TYPES) do
		local resist = output[name .. "Resist"] or 0
		local over = output[name .. "ResistOverCap"] or 0
		local cap = 0
		if name ~= "Physical" then
			cap = over > 0 and resist or modDB:Override(nil, name .. "ResistMax") or math.min(data.misc.MaxResistCap, modDB:Sum("BASE", nil, name .. "ResistMax", name ~= "Chaos" and "ElementalResistMax" or nil))
		end
		bossHit = bossHit + (tonumber(build.configTab.varControls["enemy" .. name .. "Damage"].placeholder) or 0)
		types[name] = {
			coupMax = output[name .. "MaximumHitTaken"],
			vie = output[name .. "TotalHitPool"],
			armure = output[name .. "EffectiveAppliedArmour"] or 0,
			reduction = output["Base" .. name .. "DamageReductionWhenHit"] or output["Base" .. name .. "DamageReduction"] or 0,
			reductionMax = output[name .. "DamageReductionMax"],
			resistance = resist + over,
			resistanceMax = cap,
			facteur = output[name .. "AfterReductionTakenHitMulti"],
			fixe = output[name .. "takenFlat"] or 0,
			partage = player.damageShiftTable[name]
		}
	end
	return { coupBoss = bossHit, types = types }
end

local ok, result = xpcall(function()
	load()
	local answer = { avant = readStats(build.calcsTab.mainOutput), points = countPoints(), variantes = json.decode("[]") }
	for index, variant in ipairs(request.variantes or {}) do answer.variantes[index] = simulate(variant) end
	if request.passifs then answer.passifs = rankPassives(request.passifs) end
	if request.defenses then answer.defenses = readDefenses() end
	return answer
end, function(err) return type(err) == "table" and err.message or debug.traceback(err) end)
finish(ok and result or { erreur = result })
