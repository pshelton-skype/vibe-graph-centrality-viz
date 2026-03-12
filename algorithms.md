With the  Graph, we aim to identify influential nodes and edges that, if removed, would increase the difficulty of traversing from one node to another. Measures of graph “centrality” can be used for this purpose, assigning scores to nodes and/or edges to indicate their importance based on various heuristics. After investigating and testing several centrality metrics, we recommend edge betweenness centrality as the optimal metric to rank important edges to target and remove.  

Edge betweenness is calculated based on the number of times that a given edge lies on the shortest paths between all pairs of nodes in the graph. We found that edge betweenness centrality provided the best tradeoff between reduction in  scope and number of edges that must be trimmed. Also, compared to centrality metrics that are calculated per node, edge betweenness is calculated per edge and thus aligns more closely with our practical strategy of removing edges from the graph rather than entire nodes. 

The below measures of centrality were also investigated and tested for their utility in trimming the  Graph. 

In-degree centrality: fraction of nodes in the graph that a given node’s incoming edges are connected to 

Out-degree centrality: fraction of nodes in the graph that a given node’s outgoing edges are connected to 

Betweenness centrality: calculated based on the number of times that a given node lies on the shortest paths between all pairs of other nodes in the graph 

Eigenvector centrality: Measures a node's influence by the number of links it has to other nodes, and the number of links those nodes have to other nodes, and the number of links those nodes have, etc. recursively. Accounts for a node’s extended connections (not just direct) to see influence on the whole network. Not ideal for directed graphs. 

Katz centrality: Version of eigenvector centrality that adapts for directed graphs by adding a small amount of centrality to every node, so no nodes will have zero centrality 

PageRank: Version of Katz centrality that regulates/lowers the amount of influence that highly central nodes will have on their neighbors by normalizing based on outgoing edges 

VoteRank: a metric calculated per node which uses a voting mechanism where nodes cast “votes” for their neighboring nodes. After each voting round, the voting weight of the neighbors of “elected” nodes is gradually decreased in subsequent rounds. 