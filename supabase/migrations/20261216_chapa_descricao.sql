-- "candongueiro" é a palavra angolana; em Maputo diz-se "chapa". Só o texto visível muda.
update itens set descricao = 'Faz corridas de chapa.' where id = 'carrinha' and descricao ilike '%candongueiro%';
